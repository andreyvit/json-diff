# Contributing to json-diff

Issues and pull requests are welcome. Include the smallest pair of JSON inputs that shows the problem, your command or API call, the actual and expected output, and your runtime version. Remove private data first.

For a code change, branch from `master`, add a regression test and run the suite with Node.js 18 or later.

```sh
npm ci --ignore-scripts
npm test
```

The suite uses `node --test`. CI runs on Node.js 18, 20, 22, 24 and 26 after pushes to `master` and on manual dispatch.

The maintainer decides which proposals to review, accept or reimplement. Only the repository owner has commit and publish access. Merging a pull request never grants either permission.
