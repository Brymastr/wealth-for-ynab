"""Start the API Lambda's zip, as `sam build` made it, in AWS's Lambda image for Node and send it requests.

The zip (.aws-sam/build/ApiFunction) is mounted as the function code in public.ecr.aws/lambda/nodejs:<major>,
the image the managed nodejs<major>.x runtime matches, which runs the Lambda runtime interface emulator when it
isn't on Lambda. The bundle is plain JavaScript, so the x86 image on the runner checks it as well as an arm64 one.
Each request below must get the answer the router and handlers give without YNAB or AWS (no session, unknown
route, bad dates). What fails the check: the wrong Node version, a handler that can't be loaded, a runtime error,
a wrong status code, or files in the zip other than the bundle and its source map.

Usage: smoke-test-api-zip.py <expected Node major version>
"""
import json
import os
import subprocess
import sys
import time
import urllib.request

EXPECTED_NODE = sys.argv[1].strip()
IMAGE = f'public.ecr.aws/lambda/nodejs:{EXPECTED_NODE}'
CODE = os.path.abspath('.aws-sam/build/ApiFunction')
INVOKE_URL = 'http://localhost:9000/2015-03-31/functions/function/invocations'

REQUESTS = [
    ('GET', '/auth/logout', {}, 200),
    ('POST', '/auth/verify', {}, 200),
    ('GET', '/ynab/budgets', {}, 401),
    ('GET', '/ynab/budgets/{budget_id}/stats', {'pathParameters': {'budget_id': 'x'}}, 401),
    ('GET', '/fx/usdcad', {'queryStringParameters': {'start': '2026-02-01', 'end': '2026-01-01'}}, 400),
    ('GET', '/not-a-route', {}, 404),
]


def docker(*args, check=True):
    return subprocess.run(['docker', *args], capture_output=True, text=True, check=check)


def invoke(event):
    request = urllib.request.Request(INVOKE_URL, data=json.dumps(event).encode(), method='POST')
    for _ in range(30):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.loads(response.read().decode())
        except OSError:
            time.sleep(1)
    raise RuntimeError('the function never answered on port 9000')


files = sorted(os.listdir(CODE))
print(f'Zip contents: {files}')
if files != ['app.js', 'app.js.map']:
    sys.exit(f'expected only app.js and app.js.map in {CODE}, found {files}')

version = docker('run', '--rm', '--entrypoint', 'node', IMAGE, '--version').stdout.strip()
print(f'Node {version}')
if not version.startswith(f'v{EXPECTED_NODE}.'):
    sys.exit(f'expected Node {EXPECTED_NODE}, {IMAGE} has {version}')

container = docker(
    'run', '-d', '-p', '9000:8080',
    '-v', f'{CODE}:/var/task:ro',
    '-e', 'AWS_REGION=us-east-1',
    '-e', 'AWS_ACCESS_KEY_ID=test', '-e', 'AWS_SECRET_ACCESS_KEY=test',
    '-e', 'AWS_EC2_METADATA_DISABLED=true',
    '-e', 'Environment=dev',
    '-e', 'NODE_OPTIONS=--enable-source-maps',
    IMAGE, 'app.handler',
).stdout.strip()

failures = []
try:
    for method, resource, extra, expected in REQUESTS:
        event = {'httpMethod': method, 'resource': resource, 'path': resource, 'headers': {}, 'body': None, **extra}
        answer = invoke(event)
        status = answer.get('statusCode')
        print(f'{method} {resource} -> {status} {str(answer.get("body") or answer)[:200]}')
        if str(answer.get('errorType', '')).startswith('Runtime.'):
            failures.append(f'{method} {resource}: the Lambda runtime failed: {answer["errorType"]}')
        elif status != expected:
            failures.append(f'{method} {resource}: expected {expected}, got {status}')
finally:
    print(docker('logs', container, check=False).stdout[-3000:])
    docker('rm', '-f', container, check=False)

if failures:
    for failure in failures:
        print(f'::error title=API zip::{failure}')
    sys.exit(f'{len(failures)} of {len(REQUESTS)} requests failed')
print(f'The API zip runs on Node {EXPECTED_NODE} and answered all {len(REQUESTS)} requests')
