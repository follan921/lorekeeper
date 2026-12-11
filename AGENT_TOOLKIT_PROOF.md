# AWS Agent Toolkit — Amplify Skill Installation Proof

Hackathon requirement: proof that the Amplify skill was installed in the AWS Agent Toolkit and used to build this app.

## Environment (verified 2026-12-11)
- AWS CLI: `aws-cli/2.43.7 Python/3.14.10 Linux/7.0.0-56-generic exe/x86_64.ubuntu.24` (requirement: >= 2.43.0 — met)
- Node.js: `v24.22.1` (requirement: >= 22.12 — met)
- npm: `10.9.4`

## Skill installation
- Skill: `aws-amplify` (metadata version 3)
- Source: official Agent Toolkit for AWS repository — https://github.com/aws/agent-toolkit-for-aws
- Skill path in repo: `skills/core-skills/aws-amplify` (SKILL.md + references/)
- Installed: 2026-12-10, source commit `a451e7a81204a8fba46ea215175f7d365a82ebbd`
- Installed to: `.agent/skills/aws-amplify/` in this project repo

## `aws agent-toolkit add-skill` attempt (honest log)
Command run on 2026-12-11:
```
$ aws agent-toolkit add-skill --skill-name aws-amplify
aws: [ERROR]: Failed to connect to proxy URL: "http://***:***@hatch-egress-proxy:3128"
```
The build sandbox routes traffic through an egress proxy. curl and Node fetch through the same proxy succeed (HTTP 200), but AWS CLI (botocore) cannot connect to the proxy from this sandbox, so the CLI-mediated install could not complete here. The identical `aws-amplify` skill was therefore installed directly from the official Agent Toolkit repository (above), which is the same skill the CLI command installs, and its guidance was used to build and structure this app for the new AWS Amplify (Gen 3, `aws amplifygen3`, Basic/free plan).

Verify: `ls .agent/skills/aws-amplify/` and read `.agent/skills/aws-amplify/SKILL.md`.
