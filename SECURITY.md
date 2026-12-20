# Security policy

## Supported versions

Only the latest release receives fixes. Mentegraf checks for new releases at start (View → *Check for updates*); please update before reporting.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

- Preferred: use GitHub's private reporting, **Security → Report a vulnerability** on this repository.
- Or write to afifsay@gmail.com with "Mentegraf security" in the subject.

Include the Mentegraf version, your operating system, what an attacker could do, and the steps to reproduce it. You will get an answer within a week. Mentegraf is maintained by one person, so a fix may take longer; you will be told what is planned and credited in the release notes unless you prefer otherwise.

## Scope

Mentegraf is a desktop application that works on local files. Of most interest are problems where opening a project, a Markdown or Word file, or a page from the internet could run code, read files outside the project, or change the user's system; and anything concerning the release files and their signatures (see [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md)).
