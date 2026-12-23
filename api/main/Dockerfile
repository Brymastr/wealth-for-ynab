# AWS's own Lambda base image for Node.js 26. It already includes the Lambda runtime client
# (and the runtime interface emulator for running locally), so no custom base image is needed.
FROM public.ecr.aws/lambda/nodejs:26 as base


FROM base as build
ARG FUNCTION_NAME
ARG FUNCTION_SCOPE
WORKDIR /build
COPY package*.json ./
RUN npm ci --silent
COPY . ./
RUN npm run build $FUNCTION_NAME $FUNCTION_SCOPE


FROM base as release
COPY --from=build /build/tsconfig.json ${LAMBDA_TASK_ROOT}/
COPY --from=build /build/dist/ ${LAMBDA_TASK_ROOT}/
ENV NODE_OPTIONS=--enable-source-maps
CMD ["app.handler"]
