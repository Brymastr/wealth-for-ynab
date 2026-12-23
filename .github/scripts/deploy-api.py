"""
Build each Lambda container image in template.yml, push it to the ECR repository the function already uses,
and point the function at the new image.

This only updates code. It never changes the CloudFormation stack, so a function, route or setting that isn't
in the deployed stack yet needs a one-time `sam deploy` by someone with admin rights. Such functions are skipped.

Usage: python3 .github/scripts/deploy-api.py <stack-name> <image-tag>
"""

import json
import subprocess
import sys

import yaml


class CloudFormationLoader(yaml.SafeLoader):
    """Reads template.yml, ignoring CloudFormation tags such as !Ref and !Sub."""


CloudFormationLoader.add_multi_constructor('!', lambda loader, suffix, node: None)


def run(*args: str) -> str:
    print('$', ' '.join(args), flush=True)
    return subprocess.run(args, check=True, text=True, stdout=subprocess.PIPE).stdout


def aws(*args: str):
    return json.loads(run('aws', *args, '--output', 'json'))


def stack_functions(stack: str) -> dict:
    """Logical id -> physical function name for every Lambda function in the deployed stack."""
    functions = {}
    token = None
    while True:
        args = ['cloudformation', 'list-stack-resources', '--stack-name', stack]
        if token:
            args += ['--starting-token', token]
        page = aws(*args)
        for resource in page['StackResourceSummaries']:
            if resource['ResourceType'] == 'AWS::Lambda::Function':
                functions[resource['LogicalResourceId']] = resource['PhysicalResourceId']
        token = page.get('NextToken')
        if not token:
            return functions


def main(stack: str, tag: str):
    with open('template.yml') as f:
        template = yaml.load(f, Loader=CloudFormationLoader)

    deployed = stack_functions(stack)
    updated, skipped = [], []

    for logical_id, resource in template['Resources'].items():
        if resource.get('Type') != 'AWS::Serverless::Function':
            continue
        metadata = resource.get('Metadata') or {}
        if 'DockerContext' not in metadata:
            continue

        function_name = deployed.get(logical_id)
        if function_name is None:
            print(f'::warning::Skipping {logical_id}: it is not in the {stack} stack yet. '
                  'Deploy the stack once with sam deploy to add it.')
            skipped.append(logical_id)
            continue

        current_image = aws('lambda', 'get-function', '--function-name', function_name)['Code'].get('ImageUri')
        if not current_image:
            print(f'::warning::Skipping {logical_id}: {function_name} has no container image.')
            skipped.append(logical_id)
            continue
        repository = current_image.split('@')[0].rsplit(':', 1)[0]
        image = f'{repository}:{tag}'

        context = metadata['DockerContext']
        dockerfile = f"{context}/{metadata.get('Dockerfile', 'Dockerfile')}"
        build_args = []
        for key, value in (metadata.get('DockerBuildArgs') or {}).items():
            build_args += ['--build-arg', f'{key}={value}']

        print(f'::group::{logical_id} -> {function_name}', flush=True)
        # Lambda only accepts single-platform Docker images: no provenance or SBOM attestations,
        # which newer Docker versions add by default and which turn the image into an index Lambda rejects
        run('docker', 'build', '--platform', 'linux/amd64', '--provenance=false', '--sbom=false',
            '-t', image, '-f', dockerfile, *build_args, context)
        run('docker', 'push', image)
        run('aws', 'lambda', 'update-function-code', '--function-name', function_name, '--image-uri', image,
            '--output', 'json')
        run('aws', 'lambda', 'wait', 'function-updated', '--function-name', function_name)
        print('::endgroup::', flush=True)
        updated.append(logical_id)

    print(f'Updated: {", ".join(updated) or "none"}')
    print(f'Skipped: {", ".join(skipped) or "none"}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
