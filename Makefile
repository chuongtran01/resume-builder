INPUT  ?= resumes/resume.json
OUTPUT ?= resumes/output/ChuongTran_Resume
JOB    ?= resumes/job-description.txt
OUTDIR ?= output
TEMP   ?=

.PHONY: init resume pdf html validate enhance test lint build clean help

help:
	@echo "make init      Create a starter resume JSON at $(INPUT)"
	@echo "make resume    Generate $(OUTPUT).pdf from $(INPUT)"
	@echo "make html      Generate $(OUTPUT).html from $(INPUT)"
	@echo "make validate  Generate the PDF with ATS validation"
	@echo "make enhance   Enhance INPUT for JOB with AI, writing to $(OUTDIR)/"
	@echo "make test      Run the test suite"
	@echo "make lint      Run ESLint"
	@echo "make build     Compile TypeScript to dist/"
	@echo "make clean     Remove dist/"
	@echo ""
	@echo "Override paths: make resume INPUT=path/to/resume.json OUTPUT=output/name JOB=path/to/job.txt"

init:
	npm run dev -- init --output $(INPUT)

resume: pdf

pdf:
	npm run dev -- generate --input $(INPUT) --output $(OUTPUT).pdf

html:
	npm run dev -- generate --input $(INPUT) --output $(OUTPUT).html --format html

validate:
	npm run dev -- generate --input $(INPUT) --output $(OUTPUT).pdf --validate

enhance:
	npm run dev -- enhanceResume --input $(INPUT) --job $(JOB) --output $(OUTDIR)$(if $(TEMP), --ai-temperature $(TEMP))

test:
	npm test

lint:
	npm run lint

build:
	npm run build

clean:
	npm run clean
