APP_NAME := AI-extension
DIST_DIR := dist
PACKAGE := $(DIST_DIR)/$(APP_NAME).zip
TS_CONFIG := tsconfig.json

.PHONY: check package clean

check:
	@python3 -m json.tool manifest.json >/dev/null
	@npx --yes tsc --project "$(TS_CONFIG)"
	@for file in dist-src/*.js; do node --check "$$file"; done
	@printf 'Validation passed.\n'

package: clean check
	@mkdir -p "$(DIST_DIR)"
	@cp dist-src/background.js background.js
	@cp dist-src/popup.js popup.js
	@zip -qr "$(PACKAGE)" manifest.json background.js popup.html popup.css popup.js privacy-policy.html LICENSE README.md
	@printf 'Created $(PACKAGE)\n'

clean:
	@rm -rf "$(DIST_DIR)" dist-src background.js popup.js
