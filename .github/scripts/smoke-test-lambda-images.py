"""Start each Node Lambda image that `sam build` made and invoke it once.

AWS's Lambda base images run the Lambda runtime interface emulator when they aren't on Lambda,
so `docker run` gives a local Lambda endpoint. An empty event isn't a real request, so handlers
are expected to answer with an error of their own (like a missing session token). What fails the
check is the runtime itself failing: the wrong Node version, a handler that can't be found or
loaded, or a container that doesn't start.

Usage: smoke-test-lambda-images.py <expected Node major version>
"""
import json
import re
import subprocess
import sys
import time
import urllib.request

EXPECTED_NODE = sys.argv[1].strip()
INVOKE_URL = 'http://localhost:9000/2015-03-31/functions/function/invocations'


def node_functions():
    template = open('template.yml').read()
    pattern = r'\n  (\w+):\n    Type: AWS::Serverless::Function\n    Metadata:\n((?:      .*\n)+)'
    for match in re.finditer(pattern, template):
        metadata = match.group(2)
        if 'DockerContext: api/main' in metadata:
            tag = re.search(r'DockerTag: (\S+)', metadata).group(1)
            yield match.group(1), f'{match.group(1).lower()}:{tag}'


def docker(*args, check=True):
    return subprocess.run(['docker', *args], capture_output=True, text=True, check=check)


def invoke():
    request = urllib.request.Request(INVOKE_URL, data=b'{}', method='POST')
    for _ in range(30):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read().decode()
        except OSError:
            time.sleep(1)
    raise RuntimeError('the image never answered on port 9000')


failures = []
functions = list(node_functions())
if not functions:
    sys.exit('No Node functions found in template.yml')

for name, image in functions:
    print(f'::group::{name} ({image})')
    try:
        version = docker('run', '--rm', '--entrypoint', 'node', image, '--version').stdout.strip()
        print(f'Node {version}')
        if not version.startswith(f'v{EXPECTED_NODE}.'):
            raise RuntimeError(f'expected Node {EXPECTED_NODE}, image has {version}')

        container = docker(
            'run', '-d', '-p', '9000:8080',
            '-e', 'AWS_REGION=us-east-1',
            '-e', 'AWS_ACCESS_KEY_ID=test', '-e', 'AWS_SECRET_ACCESS_KEY=test',
            '-e', 'AWS_EC2_METADATA_DISABLED=true',
            '-e', 'Environment=dev',
            image,
        ).stdout.strip()
        try:
            body = invoke()
            print(f'Response: {body[:500]}')
            try:
                error_type = json.loads(body).get('errorType', '') if body.startswith('{') else ''
            except ValueError:
                error_type = ''
            if error_type.startswith('Runtime.'):
                raise RuntimeError(f'the Lambda runtime failed: {error_type}')
        finally:
            print(docker('logs', container, check=False).stdout[-2000:])
            docker('rm', '-f', container, check=False)
    except (RuntimeError, subprocess.CalledProcessError) as error:
        detail = getattr(error, 'stderr', '') or ''
        print(f'::error title={name}::{error} {detail}'.strip())
        failures.append(name)
    print('::endgroup::')

if failures:
    sys.exit(f'{len(failures)} of {len(functions)} images failed: {", ".join(failures)}')
print(f'All {len(functions)} Node images start on Node {EXPECTED_NODE} and load their handlers')
