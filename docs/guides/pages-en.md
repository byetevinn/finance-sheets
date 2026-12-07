# GitHub Pages

In a public fork, enable GitHub Pages with GitHub Actions as its source if it is available free of charge. Publishing is disabled: the prepared workflow does not run its build or deploy jobs. Enabling it requires integration and validation of the dependencies. The application uses a relative base and hash routes. Do not include private spreadsheets, tokens or client secrets in the build; demos must use synthetic data.

For OAuth, register the fork's HTTPS origin in the Google client, without paths or fragments. See the Google authorization guide. After future enablement, to roll back a deployment, revert the commit on `main` and run the approved deployment workflow; do not force push. Availability and deployment still need verification in the destination repository.
