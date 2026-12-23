# Asana API Client

A web app for exploring the [Asana REST API](https://developers.asana.com/reference/rest-api-reference). It has one test page for each of the 311 endpoints in Asana's OpenAPI spec, with an input for every parameter and a readable view of everything that comes back.

**Try the demo: <https://asana-api-client.vercel.app>**

You need your own Asana token. The demo stores it in your browser and sends it through the demo's server to Asana with each request; the server does not save or log it. If you would rather not send your token through someone else's server, [run the app yourself](#get-started).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/response-dark.png">
  <img alt="The Get multiple projects page, with its inputs on the left and the response shown as tables on the right" src=".github/images/response-light.png">
</picture>

## What it does

- **Browse** every endpoint in a searchable tree, by name, path or verb. Pin the groups you use most to keep them at the top.
- **Fill in** each parameter with an input that suits its type: date pickers, searchable lists, on/off/not-set switches, nested groups, file uploads, or raw JSON for the whole body.
- **Find IDs by name.** An input that needs the ID of a project, person, section or other object opens a picker that searches your Asana, so you never have to look an ID up on another page. You can still paste one.
- **Send** the request and see the status code, response headers, request headers, request body and any error message from Asana.
- **Read** the response as one table per object, with a filter that hides the rows that do not match.
- **Copy** the same request as a `curl` command. It updates as you type.

It works on phones and has light and dark themes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/picker-dark.png">
  <img alt="The Section input with its picker open, listing the sections of a chosen project with their IDs" src=".github/images/picker-light.png">
</picture>

## Get started

You need Node.js 22 or later and an [Asana Personal Access Token](https://developers.asana.com/docs/personal-access-token).

```bash
npm install
```

```bash
npm run dev
```

Open <http://localhost:3000> (or the [demo](https://asana-api-client.vercel.app)), then follow the steps in [Use it](#use-it).

> [!WARNING]
> Requests run against your real Asana data. The app asks for confirmation before a `DELETE`, but not before other changes. Use a test workspace when you can.

## Use it

### 1. Save your token

1. In Asana's [developer console](https://app.asana.com/0/my-apps), create a Personal Access Token and copy it.
2. In the app, open **Settings** (the gear at the top right), paste the token and select **Save token**.
3. Select **Test connection**. The app asks Asana who you are and shows "Connected as" with your name.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/diagrams/save-token-dark.svg">
  <img alt="Sequence: you paste the token in Settings, which stores it in the browser. Test connection sends it through the relay to Asana, and the answer comes back as Connected as your name" src=".github/diagrams/save-token-light.svg">
</picture>

### 2. Fill in an endpoint, and find IDs by name

Choose an endpoint in **API Resources** and fill in its inputs. When one needs the ID of an Asana object, open its picker and type part of the name. Some objects live inside others, so the picker may first ask for a workspace or project. Lists are kept in memory for five minutes, so opening the same one again sends nothing.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/diagrams/find-id-dark.svg">
  <img alt="Sequence: you open the picker and type a name, the relay asks Asana for the matching list, and the object you choose fills the input with its ID" src=".github/diagrams/find-id-light.svg">
</picture>

### 3. Send the request

Select the button named after the action, such as **Get multiple projects**. A `DELETE` asks you to confirm first. The results show Asana's status, headers and body, and the `curl` command for the same request.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/diagrams/send-request-dark.svg">
  <img alt="Sequence: the page sends the operation ID, your inputs and the token to the relay, which calls Asana and returns the full exchange with the token masked" src=".github/diagrams/send-request-light.svg">
</picture>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/diagrams/architecture-dark.svg">
  <img alt="Architecture: Settings, browser storage, the endpoint pages and the ID picker run in your browser. They call the relay on the app's server, which looks up the operation and calls the Asana API" src=".github/diagrams/architecture-light.svg">
</picture>

Asana's browser rules hide most response headers from web pages. To show all of them, the page sends each request to a small relay on the app's own server, and the relay calls Asana.

The relay accepts operation IDs, not URLs, so it can only call endpoints in the Asana spec. It refuses requests that do not come from the app's own pages, and masks the token in what it sends back.

The endpoint pages are not written by hand. A script turns the spec into one small JSON file per endpoint, and a single page template renders them all:

```mermaid
flowchart LR
    spec[spec/asana_oas.yaml] --> script[npm run spec:generate]
    script --> data[src/generated]
    data --> tree[API Resources tree]
    data --> pages[311 endpoint pages]
    data --> relay[Relay]
```

| Folder            | Contents                                                                            |
| ----------------- | ----------------------------------------------------------------------------------- |
| `scripts/`        | Downloads the spec and turns it into page data                                      |
| `src/lib/`        | Logic without any interface: building requests, the relay, response tables, storage |
| `src/components/` | Reusable components built on [HeroUI](https://heroui.com)                           |
| `src/app/`        | Next.js routes                                                                      |
| `e2e/`, `tests/`  | Browser tests, and a local stand-in for Asana                                       |

## Your token

- It is stored **unencrypted** in your browser's local storage. Clear it in Settings when you use a shared computer.
- Each request sends it through the app's server to Asana. The server does not save or log it.
- Copied `curl` commands refer to `$ASANA_TOKEN` and never contain the token itself.

There is no database. Inputs, the names of objects you picked, and where you last searched are kept in the browser tab's session storage. The workspace you last searched in is kept in local storage. Changing or clearing the token removes the names and places.

## Limits

- A few kinds of object, such as jobs, cannot be listed through Asana's API. Those inputs stay text boxes.
- Uploads and responses can be up to 4 MB, because of [Vercel's limit on function payloads](https://vercel.com/docs/functions/limitations#request-body-size).
- A request that takes longer than 60 seconds is stopped.

## Update the spec

```bash
npm run spec:fetch
```

```bash
npm run spec:generate
```

New endpoints appear on their own. A new group also needs an icon in `src/lib/icons/groups.ts`; a test fails until it has one.

## Test

```bash
npm test
```

The browser tests run the production build against the local stand-in, so they never contact Asana or need a token:

```bash
npx playwright install chromium
```

```bash
npm run build
```

```bash
npm run test:e2e
```

## License

[MIT](LICENSE). The bundled OpenAPI spec belongs to Asana and is licensed under Apache 2.0; see [NOTICE](NOTICE).

This is an independent project. It is not affiliated with, endorsed by or supported by Asana, Inc. "Asana" is a trademark of Asana, Inc.
