# GitHub Pages

In a public fork, enable GitHub Pages with GitHub Actions as its source if it is available free of charge. The workflow is started manually and deploys only `main` after its CI. The application uses a relative base and hash routes. Do not include private spreadsheets, tokens or client secrets in the build; demos must use synthetic data.

For OAuth, register the fork's HTTPS origin in the Google client, without paths or fragments. See the Google authorization guide. To roll back a deployment, revert the commit on `main` and run the approved deployment workflow; do not force push. Availability and deployment still need verification in the destination repository.
