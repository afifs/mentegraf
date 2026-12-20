# Code signing policy

Mentegraf is applying to the [SignPath Foundation](https://signpath.org) open-source code signing programme. Once the application is approved, the Windows installers and portable executables published on the [Releases](https://github.com/afifs/mentegraf/releases) page will be signed:

> Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

Until then, releases are not signed.

## What is signed

Only files built from this repository: `Mentegraf Setup <version>.exe` and `Mentegraf <version>.exe` for Windows. They are built from the tagged source by the GitHub Actions workflow [`.github/workflows/build.yml`](.github/workflows/build.yml) on GitHub-hosted runners; nothing built on a personal computer is signed. Third-party components bundled with the application (Electron, the Hunspell dictionaries and the other open-source libraries listed in `package.json`) are not the project's own work and are not presented as such.

The macOS and Linux builds are not covered by this policy.

## Team roles

| Role | Members |
|---|---|
| Committers and reviewers | [Afif Say](https://github.com/afifs) |
| Approvers | [Afif Say](https://github.com/afifs) |

Every signing request is approved by hand by an approver. Changes from people outside the team are reviewed by a reviewer before they are merged. All team members use multi-factor authentication on GitHub and SignPath.

## Privacy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it, apart from the update check described in [PRIVACY.md](PRIVACY.md), which sends only the application's name and version and can be turned off.

See [PRIVACY.md](PRIVACY.md) for every connection Mentegraf makes.

## Reporting

Security problems: see [SECURITY.md](SECURITY.md). A signed file that you believe was not built from this repository, or any other misuse of the signature, can be reported the same way and to [SignPath Foundation](https://signpath.org).
