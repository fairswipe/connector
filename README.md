# FairSwipe Connector

Look up U.S. credit card surcharge and cash discount laws by state from Claude, ChatGPT, Gemini and other assistants that support connectors (MCP servers). Read-only, free, no account or key.

- **Address:** `https://mcp.fairswipe.co/mcp`
- **About it:** https://fairswipe.co/connector
- **The data:** https://fairswipe.co/data/surcharge-laws (CC BY 4.0, DOI https://doi.org/10.5281/zenodo.25569427, which always opens the newest version)

Every answer carries its source link, the date it was last verified and a link to the page on fairswipe.co. The data is general information, not legal advice.

## Add It to Your Assistant

In your assistant's settings, add a custom connector (some assistants call it an MCP server) and paste the address above. It needs no sign-in.

In Kiro, [add it in one click](https://kiro.dev/launch/mcp/add?name=fairswipe&config=%7B%22url%22%3A%22https%3A%2F%2Fmcp.fairswipe.co%2Fmcp%22%2C%22disabled%22%3Afalse%2C%22autoApprove%22%3A%5B%5D%7D).

## What It Can Look Up

| Lookup | Answers | Try asking |
| --- | --- | --- |
| `get_state_surcharge_rule` | What does one state's law say about credit card surcharges and cash discounts? | Can a restaurant in Colorado add a fee for paying by credit card? |
| `list_states_by_surcharge_answer` | Which states allow, limit or ban credit card surcharges? | Which states ban credit card surcharges? |
| `get_card_network_surcharge_rule` | What do Visa, Mastercard, American Express or Discover require of a merchant that surcharges? | What is Visa's cap on credit card surcharges, and how much notice does it require? |
| `list_sources` | Which statutes, rulings and documents does an entry rest on? | What sources back up the Texas entry? |
| `list_changes` | What has changed, and when? | What changed in surcharge law since January 2026? |
| `get_dataset_info` | What is this dataset, and how do I cite it? | How do I cite FairSwipe's surcharge data? |

## Inputs and What Comes Back

| Lookup | Input | Returns |
| --- | --- | --- |
| `get_state_surcharge_rule` | `state`: a state name or two-letter code ("DC" for the District of Columbia, "PR" for Puerto Rico) | The short answer, any cap, the statute text, citation, source link, last-verified date and notes |
| `list_states_by_surcharge_answer` | `answer` (optional): one short answer, such as "No" | One line per state with its answer, cap, citation and last-verified date, plus a count per answer |
| `get_card_network_surcharge_rule` | `network`: Visa, Mastercard, American Express or Discover | Whether surcharging is allowed, the cap, the notice period, debit and prepaid handling, citation and source link |
| `list_sources` | `place`: a state, a card network, or "United States" | Each source's type, citation, link and the date it was last read |
| `list_changes` | `since` (optional, YYYY-MM-DD) and `place` (optional) | Dated changes, newest first, each with a summary and its source |
| `get_dataset_info` | None | Title, version, release date, DOI, license, citation and download address |

Every answer also carries the dataset's version, release date, DOI and license.

## What It Doesn't Do

- It only reads FairSwipe's public data. It can't change anything.
- It covers state law and the four major card networks' published rules. City rules and a merchant's processor agreement can add more.
- An assistant can still misread or misstate an answer. Check the linked source before you rely on it.

## Run It Yourself

The hosted address above is the easy way. To run the same connector on your own computer (Node.js 20 or newer), use the npm package:

```bash
npx -y fairswipe-connector
```

The package reads FairSwipe's newest data from https://fairswipe.co/connector/data/v1.json when it starts, and at most once an hour while it is in use. It sends nothing about you or your question. If it can't reach that address, it answers from the copy inside the package. Every answer says which version of the data it came from.

To keep it off the network, set `FAIRSWIPE_OFFLINE=1`. It then answers only from the built-in copy.

In an assistant that starts a local connector from a settings file, the entry is:

```json
{ "mcpServers": { "fairswipe": { "command": "npx", "args": ["-y", "fairswipe-connector"] } } }
```

Or from the source:

```bash
git clone https://github.com/fairswipe/connector.git
cd connector
npm install
node bin/fairswipe-connector.mjs
```

It then talks over standard input and output, which is how assistants start a local connector.

## Licenses

The connector's code is released under the MIT License. The data it returns is licensed CC BY 4.0. Neither license covers the FairSwipe name or logo. Details: `NOTICE.md`.

## Privacy and Terms

Use of the hosted connector is covered by FairSwipe's [Privacy Policy](https://fairswipe.co/privacy) and [Terms of Use](https://fairswipe.co/terms).

## Support

Questions or problems with the connector: email info@fairswipe.co.

## Corrections

Email info@fairswipe.co. Fixes to the data are dated on the [changelog](https://fairswipe.co/data/surcharge-laws/changelog).

## Cite the Data

FairSwipe. U.S. Credit Card Surcharge Laws by State. https://doi.org/10.5281/zenodo.25569427

That address opens the newest version. The `get_dataset_info` lookup gives the exact citation, with its version and date, for the data you used.
