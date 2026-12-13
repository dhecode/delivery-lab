# Delivery Lab

Two small web apps and one iPhone experiment by Utkarsh Srivastava. Each starts with a decision a user has to make.

**[Try the Signoff case study](https://dhecode.github.io/delivery-lab/signoff.html)** — draft a client request, review a version and download a sample decision. The page also includes a contact link for agencies interested in a pilot.

| Project | Try it | Engineering question |
| --- | --- | --- |
| Signoff | [Try approvals](https://dhecode.github.io/delivery-lab/#signoff) | What happens when two reviewers reply at the same time? |
| Relay | [Try triage](https://dhecode.github.io/delivery-lab/#relay) | When should a classifier leave a ticket for a human? |
| Recall | [Web preview](https://dhecode.github.io/delivery-lab/#recall) · [SwiftUI source](Recall.swift) | Can I find a screenshot by searching the words in it? |

The public demos run in memory in your browser. Reload to start fresh. Recall uses prepared text to simulate a scan. The Node.js API and SQLite database run in the local version below.

## Run the web projects

Use Node.js 24.21 or newer. Both apps share one small HTTP server and a local SQLite file. No package installation or API key is needed.

```sh
node --test lab.test.mjs
node server.mjs
```

Open [local approvals](http://127.0.0.1:4812/approvals) or [local incidents](http://127.0.0.1:4812/incidents). Choose **Try example**, then **Add record**. Refresh to verify persistence. Tests use separate in-memory databases.

### Signoff

A reviewer approves one version or asks for changes. Add a new record for a revised version. To see a conflict, open the same pending record in two tabs and submit opposite decisions. The second request receives HTTP 409. The condition on the SQL update makes the check and write a single operation.

### Relay

Try “smtp rejected” and then “grey screen”. The first should suggest Delivery. The second should go to manual review. The classifier uses six synthetic examples, equal priors and add-one smoothing. It scores distinct known words and abstains when the top log scores differ by less than 0.45. That threshold is a heuristic. The words displayed are input matches, not proof of the cause.

The browser sends JSON to /api/approvals or /api/incidents. GET lists records, POST creates one and PATCH records a decision. The server validates decisions and persists notes. These are local single-user demos with no sign-in or tenant isolation. Use synthetic data. Before a shared deployment I would add authenticated reviewers, access checks, change history and an independent evaluation set.

## Recall for iOS

Source prototype for iOS 17+. In Xcode create a SwiftUI app, replace the generated app entry point with Recall.swift and include it in the app target. The file includes its own view and SwiftData model. No backend is required. This source still needs a Mac build and device testing.

Pick an image with the system picker. Vision reads its text and SwiftData stores the result. Search is a case-insensitive substring match. The app stores no second copy of the image. Only share extracted text you intend to disclose.

Device checklist: import a screenshot twice, try a blank image, relaunch, search for a phrase, delete the filtered result and confirm the other saved items remain.
