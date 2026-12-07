INPUT  ?= resumes/resume.json
OUTPUT ?= resumes/output/ChuongTran_Resume

.PHONY: resume pdf html validate test build clean help

help:
	@echo "make resume    Generate $(OUTPUT).pdf from $(INPUT)"
	@echo "make html      Generate $(OUTPUT).html from $(INPUT)"
	@echo "make validate  Generate the PDF with ATS validation"
	@echo "make test      Run the test suite"
	@echo "make build     Compile TypeScript to dist/"
	@echo "make clean     Remove dist/"
	@echo ""
	@echo "Override paths: make resume INPUT=path/to/resume.json OUTPUT=output/name"

resume: pdf

pdf:
	npm run dev -- generate --input $(INPUT) --output $(OUTPUT).pdf

html:
	npm run dev -- generate --input $(INPUT) --output $(OUTPUT).html --format html

validate:
	npm run dev -- generate --input $(INPUT) --output $(OUTPUT).pdf --validate

test:
	npm test

build:
	npm run build

clean:
	npm run clean
