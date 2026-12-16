# Issue workflow

For each new issue, start from updated `main` and create a separate
`issue/<short-kebab-case-name>` branch. Keep the change focused on that issue.
Run the Angular tests, production build and Playwright suite described in
README.md. Push the branch and open a pull request targeting `main`.
Merge after testing passes and repository checks and approvals are satisfied.
Verify the merge on GitHub and fast-forward local `main`.
