# Validate extension sources and create a store-ready ZIP.

APP_NAME := AI-extension
DIST_DIR := dist
PACKAGE := $(DIST_DIR)/$(APP_NAME).zip

.PHONY: check package clean

check:
	@python3 -m json.tool manifest.json >/dev/null
	@for file in *.js; do node --check "$$file"; done
	@printf 'Validation passed.\n'

package: clean check
	@mkdir -p "$(DIST_DIR)"
	@zip -qr "$(PACKAGE)" manifest.json background.js popup.html popup.css popup.js privacy-policy.html LICENSE README.md
	@printf 'Created $(PACKAGE)\n'

clean:
	@rm -rf "$(DIST_DIR)"
