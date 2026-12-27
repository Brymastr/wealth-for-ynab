# sam build runs this for ApiFunction (BuildMethod: makefile in template.yml), with ARTIFACTS_DIR set to the
# function's build folder. The zip holds only the bundle and its source map.
build-ApiFunction:
	npm ci --no-audit --no-fund --silent
	node esbuild.js
	cp dist/app.js dist/app.js.map "$(ARTIFACTS_DIR)/"
