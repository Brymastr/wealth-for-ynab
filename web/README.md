# web

## Project setup

```
npm install
```

### Compiles and hot-reloads for development

```
npm run serve
```

### Mock data (no YNAB login)

The local dev server and the dev site (wealth.dorsay.dev) have a `/mock` page that opens the app on made-up
sample plans, so fixes can be checked and screenshotted without signing in to YNAB or showing real numbers.

```
npm run dev:mock
```

or open `/mock` on the dev site. The sample data is seeded, so it's the same on every load (Randomize picks new
numbers; logging out or opening `/mock` again goes back to the usual ones). The nav says "Mock data" whenever it's
showing. It's turned on by `VITE_APP_MOCK_DATA=true` in `.env.development`; production builds leave the page out.

### Compiles and minifies for production

```
npm run build
```

### Lints and fixes files

```
npm run lint
```

### Customize configuration

See [Configuration Reference](https://cli.vuejs.org/config/).
