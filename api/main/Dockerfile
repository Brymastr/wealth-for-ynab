FROM ghcr.io/brymastr/lambda-ric-node:latest as base


FROM base as build
ARG FUNCTION_NAME
ARG FUNCTION_SCOPE
COPY package*.json ./
RUN npm ci --silent
COPY . ./
RUN npm run build $FUNCTION_NAME $FUNCTION_SCOPE


FROM base as release
COPY --from=build /home/node/app/tsconfig.json .
COPY --from=build /home/node/app/dist/ .
ENV NODE_OPTIONS=--enable-source-maps
# Lambda's file system is read-only outside /tmp. The base image starts the runtime client through npx,
# which tries to create a cache in the home directory and fails, so start it with node directly instead.
ENV HOME=/tmp
ENTRYPOINT ["node", "/home/node/aws-lambda-ric/bin/index.js"]
CMD ["app.handler"]
