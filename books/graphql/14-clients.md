<!-- part: Production -->
# GraphQL Clients

> From a plain HTTP POST to Apollo Client's normalized cache, urql, Relay, and generated typed hooks, plus Python clients with httpx and gql.

## The wire protocol

A GraphQL request over HTTP is a POST with a JSON body. Any HTTP client works.

| Field | Type | Purpose |
|---|---|---|
| `query` | string | Document text |
| `operationName` | string | Which operation to run if the document has several |
| `variables` | object | Values for `$variables` |
| `extensions` | object | Persisted-query hash, tracing, etc. |

Headers: `Content-Type: application/json`, `Accept: application/graphql-response+json, application/json`.

Never interpolate user input into the query string. Always use variables: it prevents injection and lets servers cache parsed documents.

## fetch (browser or Node 18+)

```javascript
const ENDPOINT = "http://localhost:8000/graphql";

export async function request(query, variables = {}, token) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/graphql-response+json, application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok && res.headers.get("content-type")?.includes("json") === false) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = await res.json();
  if (body.errors?.length && !body.data) {
    const err = new Error(body.errors[0].message);
    err.errors = body.errors;
    throw err;
  }
  return body; // { data, errors? }
}

const BOOKS = /* GraphQL */ `
  query Books($first: Int!, $search: String) {
    books(first: $first, search: $search) {
      id
      title
      author { name }
    }
  }
`;

const { data } = await request(BOOKS, { first: 5, search: "earth" });
console.table(data.books);
```

## Python: httpx

```python
import httpx

ENDPOINT = "http://localhost:8000/graphql"

QUERY = """
query Books($first: Int!, $search: String) {
  books(first: $first, search: $search) {
    id
    title
    price
    author { name }
  }
}
"""


class GraphQLError(Exception):
    def __init__(self, errors: list[dict]):
        super().__init__(errors[0]["message"])
        self.errors = errors


def execute(client: httpx.Client, query: str, variables: dict | None = None) -> dict:
    resp = client.post(ENDPOINT, json={"query": query, "variables": variables or {}})
    resp.raise_for_status()
    body = resp.json()
    if body.get("errors") and body.get("data") is None:
        raise GraphQLError(body["errors"])
    return body


if __name__ == "__main__":
    with httpx.Client(timeout=10.0, headers={"Authorization": "Bearer dev-token"}) as c:
        result = execute(c, QUERY, {"first": 3})
        for b in result["data"]["books"]:
            print(b["title"], "by", b["author"]["name"])
```

Async version, issuing queries concurrently:

```python
import asyncio
import httpx

async def main() -> None:
    async with httpx.AsyncClient(base_url="http://localhost:8000", timeout=10) as c:
        async def run(q, v=None):
            r = await c.post("/graphql", json={"query": q, "variables": v or {}})
            return r.json()["data"]

        books, count = await asyncio.gather(
            run("{ books(first: 2) { title } }"),
            run("{ bookCount }"),
        )
        print(books, count)

asyncio.run(main())
```

## Python: `gql`

`gql` adds document parsing, client-side validation against the schema, transports (HTTP, WebSocket), and subscriptions.

```bash
pip install "gql[httpx,websockets]"
```

```python
from gql import Client, gql
from gql.transport.httpx import HTTPXAsyncTransport
import asyncio

transport = HTTPXAsyncTransport(
    url="http://localhost:8000/graphql",
    headers={"Authorization": "Bearer dev-token"},
)

QUERY = gql("""
    query Books($first: Int!) {
      books(first: $first) { id title price }
    }
""")

ADD = gql("""
    mutation AddBook($input: AddBookInput!) {
      addBook(input: $input) {
        __typename
        ... on Book { id title }
        ... on ValidationProblem { field message }
      }
    }
""")


async def main():
    async with Client(
        transport=transport,
        fetch_schema_from_transport=True,   # validate documents locally
    ) as session:
        result = await session.execute(QUERY, variable_values={"first": 2})
        print(result["books"])

        created = await session.execute(
            ADD,
            variable_values={"input": {"title": "Dawn", "price": 10.5, "authorId": "2"}},
        )
        print(created["addBook"])

asyncio.run(main())
```

A subscription over WebSocket:

```python
from gql.transport.websockets import WebsocketsTransport

ws = WebsocketsTransport(url="ws://localhost:8000/graphql")
async with Client(transport=ws) as session:
    async for msg in session.subscribe(gql("subscription { bookAdded { title } }")):
        print(msg)
```

## Apollo Client (React)

**How it flows — useQuery with fetch policies**

```mermaid
flowchart LR
  A["Component<br/>useQuery(GET_USER)"]:::input --> B{"Fetch policy<br/>cache-first"}:::logic
  B --> C["Read InMemoryCache<br/>all fields present?"]:::data
  C -->|hit| D["Return data<br/>no network"]:::output
  C -->|miss| E["Apollo Link chain<br/>auth, retry, HTTP"]:::step
  E --> F["GraphQL server"]:::step
  F --> G["Write result<br/>normalized into cache"]:::data
  G --> H["Component re-renders<br/>loading false, data set"]:::output
  E -.->|network error| I["error state<br/>retry or show message"]:::warn
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
With cache-first a full cache hit skips the network; otherwise the link chain fetches, the result is normalized, and every watching component updates.

Apollo Client is the most widely used JS client. It couples a network layer with a **normalized cache**.

```bash
npm i @apollo/client graphql
```

### Setup

```javascript
// apollo.js
import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";

const http = new HttpLink({ uri: "http://localhost:8000/graphql" });

const auth = setContext(async (_, { headers }) => ({
  headers: { ...headers, authorization: `Bearer ${await getToken()}` },
}));

const errors = onError(({ graphQLErrors, networkError }) => {
  graphQLErrors?.forEach((e) => {
    if (e.extensions?.code === "UNAUTHENTICATED") window.location.assign("/login");
  });
  if (networkError) console.warn("network", networkError);
});

export const client = new ApolloClient({
  link: ApolloLink.from([errors, auth, http]),
  cache: new InMemoryCache(),
});
```

```jsx
// main.jsx
import { ApolloProvider } from "@apollo/client";
import { createRoot } from "react-dom/client";
import { client } from "./apollo";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <ApolloProvider client={client}><App /></ApolloProvider>
);
```

### useQuery

```jsx
import { gql, useQuery } from "@apollo/client";

const BOOKS = gql`
  query Books($first: Int!) {
    books(first: $first) {
      id
      title
      price
      author { id name }
    }
  }
`;

export function BookList() {
  const { data, loading, error, refetch, networkStatus } = useQuery(BOOKS, {
    variables: { first: 10 },
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
    notifyOnNetworkStatusChange: true,
  });

  if (loading && !data) return <p>Loading...</p>;
  if (error && !data) return <p>Error: {error.message}</p>;

  return (
    <>
      <button onClick={() => refetch()} disabled={networkStatus === 4}>Refresh</button>
      <ul>
        {data.books.map((b) => (
          <li key={b.id}>{b.title} by {b.author.name} (${b.price})</li>
        ))}
      </ul>
    </>
  );
}
```

Fetch policies:

| Policy | Behavior |
|---|---|
| `cache-first` (default) | Return cache if complete, else network |
| `cache-and-network` | Return cache immediately, then update from network |
| `network-only` | Always network, write to cache |
| `no-cache` | Network, do not touch cache |
| `cache-only` | Cache only, never network |

### useMutation

```jsx
const ADD_REVIEW = gql`
  mutation AddReview($bookId: ID!, $rating: Int!, $comment: String) {
    addReview(bookId: $bookId, rating: $rating, comment: $comment) {
      id
      rating
      comment
    }
  }
`;

function ReviewForm({ bookId }) {
  const [addReview, { loading, error }] = useMutation(ADD_REVIEW);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await addReview({ variables: { bookId, rating: 5, comment: "Great" } });
      }}
    >
      <button disabled={loading}>Submit review</button>
      {error && <span>{error.message}</span>}
    </form>
  );
}
```

## The normalized cache

Apollo does not store whole responses by query. It **flattens** results into entities keyed by `__typename:id` and stores references.

```mermaid
flowchart TD
    Q["ROOT_QUERY: books(first:10)"] --> R1["ref Book:1"]
    Q --> R2["ref Book:2"]
    R1 --> B1["Book:1 title, price, author ref"]
    B1 --> A1["Author:1 name"]
    R2 --> B2["Book:2 title, price, author ref"]
    B2 --> A1
```

What the cache holds:

```json
{
  "ROOT_QUERY": {
    "__typename": "Query",
    "books({\"first\":10})": [{ "__ref": "Book:1" }, { "__ref": "Book:2" }]
  },
  "Book:1": { "__typename": "Book", "id": "1", "title": "The Dispossessed",
              "price": 12.5, "author": { "__ref": "Author:1" } },
  "Book:2": { "__typename": "Book", "id": "2", "title": "A Wizard of Earthsea",
              "price": 9, "author": { "__ref": "Author:1" } },
  "Author:1": { "__typename": "Author", "id": "1", "name": "Ursula K. Le Guin" }
}
```

Consequences:

- Always select `id` (and `__typename`, added automatically). Without it, objects cannot be normalized and are stored inline under their parent.
- A mutation returning `Book { id price }` updates `Book:1` and **every query that displays it re-renders** with no refetch.
- Entities without `id` can be configured: `typePolicies: { Book: { keyFields: ["isbn"] } }`.

### Type policies and pagination merging

```javascript
const cache = new InMemoryCache({
  typePolicies: {
    Book: { keyFields: ["id"] },
    Query: {
      fields: {
        books: {
          keyArgs: ["search"],                 // cache separately per search, not per page
          merge(existing = [], incoming, { args }) {
            const merged = existing.slice(0);
            const offset = args?.offset ?? 0;
            incoming.forEach((item, i) => { merged[offset + i] = item; });
            return merged;
          },
        },
      },
    },
  },
});
```

For Relay-style connections use `relayStylePagination()` from `@apollo/client/utilities`.

## Updating the cache after a mutation

**How it flows — cache update after a mutation**

```mermaid
flowchart LR
  A["useMutation<br/>addTodo"]:::input --> B["Send to server"]:::step
  B --> C["Response<br/>new Todo with id and __typename"]:::output
  C --> D["Normalize<br/>Todo:7 written to cache"]:::data
  D --> E{"Is it in a<br/>cached list?"}:::logic
  E -->|no, edit of existing| F["Watching queries<br/>re-render automatically"]:::output
  E -->|yes, new item| G["update() or refetchQueries<br/>modify the list field"]:::step
  G --> F
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
```
Edits to an existing object update the cache for free through its ID; a brand-new item needs you to add it to the right list.

Three techniques, from simplest to most flexible:

### 1. Return the changed object (automatic)

If the mutation returns an entity with `id`, the cache updates it automatically. This handles edits.

### 2. Refetch queries

```javascript
const [addBook] = useMutation(ADD_BOOK, {
  refetchQueries: [{ query: BOOKS, variables: { first: 10 } }],
  // or refetchQueries: ["Books"]  // by operation name
  awaitRefetchQueries: true,
});
```

Simple and correct, but costs a network round trip.

### 3. `update` function (creates/deletes)

Creating or deleting changes **lists**, which the cache cannot infer.

```javascript
const [addBook] = useMutation(ADD_BOOK, {
  update(cache, { data: { addBook } }) {
    if (addBook.__typename !== "Book") return;           // union: skip errors
    cache.modify({
      fields: {
        books(existing = []) {
          const ref = cache.writeFragment({
            data: addBook,
            fragment: gql`fragment NewBook on Book { id title price }`,
          });
          return [ref, ...existing];
        },
      },
    });
  },
});

const [deleteBook] = useMutation(DELETE_BOOK, {
  update(cache, _, { variables }) {
    cache.evict({ id: cache.identify({ __typename: "Book", id: variables.id }) });
    cache.gc();   // remove dangling references
  },
});
```

### Optimistic UI

```javascript
addReview({
  variables: { bookId, rating: 5, comment: "Great" },
  optimisticResponse: {
    addReview: { __typename: "Review", id: "temp-1", rating: 5, comment: "Great" },
  },
  update(cache, { data }) {
    cache.modify({
      id: cache.identify({ __typename: "Book", id: bookId }),
      fields: {
        reviews(existing = []) {
          const ref = cache.writeFragment({
            data: data.addReview,
            fragment: gql`fragment R on Review { id rating comment }`,
          });
          return [...existing, ref];
        },
      },
    });
  },
});
```

The UI updates instantly; when the real response arrives the optimistic layer is discarded and replaced. If the server errors, the optimistic data rolls back.

## Client-side union handling

```jsx
const { data } = await addBook({ variables: { input } });
switch (data.addBook.__typename) {
  case "Book": navigate(`/books/${data.addBook.id}`); break;
  case "ValidationProblem": setFieldError(data.addBook.field, data.addBook.message); break;
}
```

Apollo needs `possibleTypes` for fragments on unions and interfaces to match correctly (codegen generates it):

```javascript
new InMemoryCache({ possibleTypes: { AddBookResult: ["Book", "ValidationProblem"] } });
```

## urql

urql is a lighter, more modular client. Its default cache is **document-based** (keyed by query and variables, invalidated by `__typename`), and **Graphcache** adds normalization.

```bash
npm i urql graphql @urql/exchange-graphcache
```

```jsx
import { Client, Provider, cacheExchange, fetchExchange, gql, useQuery, useMutation } from "urql";

const client = new Client({
  url: "http://localhost:8000/graphql",
  exchanges: [cacheExchange, fetchExchange],
  fetchOptions: () => ({ headers: { authorization: `Bearer ${getToken()}` } }),
});

const BooksQuery = gql`
  query ($first: Int!) { books(first: $first) { id title } }
`;

function Books() {
  const [{ data, fetching, error }, reexecute] = useQuery({
    query: BooksQuery,
    variables: { first: 5 },
    requestPolicy: "cache-and-network",
  });
  if (fetching) return <p>Loading</p>;
  if (error) return <p>{error.message}</p>;
  return (
    <>
      <ul>{data.books.map((b) => <li key={b.id}>{b.title}</li>)}</ul>
      <button onClick={() => reexecute({ requestPolicy: "network-only" })}>Reload</button>
    </>
  );
}

export default () => <Provider value={client}><Books /></Provider>;
```

With the default document cache, a mutation that returns type `Book` invalidates every cached query whose result contained `Book`, so they refetch automatically. Simple, predictable, but less granular than Apollo.

| Aspect | Apollo Client | urql |
|---|---|---|
| Bundle size | Larger | Smaller |
| Default cache | Normalized | Document (normalized via Graphcache) |
| Extensibility | Links | Exchanges |
| DevTools | Mature | Good |
| Ecosystem | Largest, features like `@defer`, local state | Focused, composable |

## Relay overview

Relay is Meta's client, and it is opinionated and compiler-driven.

Core ideas:

1. **Colocated fragments**: each component declares exactly the data it needs as a fragment.
2. **Compiler**: `relay-compiler` extracts fragments, validates against the schema, and generates artifacts and types.
3. **Fragment masking**: a component can only read the fields in its own fragment, preventing accidental coupling.
4. **Global Object Identification**: `interface Node { id: ID! }` and `node(id: ID!)` so any object can be refetched.
5. **Connections**: cursor pagination spec (`edges`, `node`, `cursor`, `pageInfo`) with `@connection`.

```jsx
import { graphql, useFragment, useLazyLoadQuery } from "react-relay";

function BookRow({ book }) {
  const data = useFragment(
    graphql`
      fragment BookRow_book on Book { title price author { name } }
    `,
    book
  );
  return <li>{data.title} ({data.author.name})</li>;
}

export function BookList() {
  const data = useLazyLoadQuery(
    graphql`
      query BookListQuery { books(first: 10) { id ...BookRow_book } }
    `,
    {}
  );
  return <ul>{data.books.map((b) => <BookRow key={b.id} book={b} />)}</ul>;
}
```

Relay's payoff is scale and performance in large apps; the cost is conventions the server must follow (Node interface, connections) and a steeper learning curve.

## GraphQL Code Generator: typed hooks

Hand-typing results invites drift. Codegen reads your schema plus your operations and emits TypeScript types, and with the **client preset**, a typed `graphql()` function.

```bash
npm i -D @graphql-codegen/cli @graphql-codegen/client-preset
```

```typescript
// codegen.ts
import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
  schema: "http://localhost:8000/graphql",
  documents: ["src/**/*.tsx", "src/**/*.ts"],
  ignoreNoDocuments: true,
  generates: {
    "./src/gql/": {
      preset: "client",
      config: { useTypeImports: true, enumsAsTypes: true },
    },
  },
};
export default config;
```

```bash
npx graphql-codegen --watch
```

Usage with full inference, with no manual types:

```tsx
import { useQuery } from "@apollo/client";
import { graphql } from "./gql";

const BooksDocument = graphql(`
  query Books($first: Int!) {
    books(first: $first) { id title price author { name } }
  }
`);

export function BookList() {
  const { data } = useQuery(BooksDocument, { variables: { first: 10 } });
  //      ^? data: { books: Array<{ id: string; title: string; price: number; author: { name: string } }> } | undefined
  return <ul>{data?.books.map((b) => <li key={b.id}>{b.title}</li>)}</ul>;
}
```

Typos in fields or missing variables become **compile errors**. Codegen can also output `possibleTypes`, persisted-document manifests, and fragment types for masking.

Alternative generator plugins: `typescript-react-apollo` (generates `useBooksQuery` hooks), `typed-document-node`, `typescript-urql`. For Python clients, `ariadne-codegen` generates typed async clients from the schema and `.graphql` files.

```bash
pip install ariadne-codegen
```

```toml
# pyproject.toml
[tool.ariadne-codegen]
schema_path = "schema.graphql"
queries_path = "queries.graphql"
target_package_name = "bookstore_client"
```

```python
from bookstore_client import Client

client = Client(url="http://localhost:8000/graphql")
result = await client.books(first=5)   # typed pydantic models
print(result.books[0].title)
```

## Request flow

```mermaid
sequenceDiagram
    participant UI as React component
    participant AC as Apollo Client
    participant CA as Normalized cache
    participant SV as GraphQL server
    UI->>AC: useQuery(BOOKS)
    AC->>CA: read BOOKS
    CA-->>AC: partial or miss
    AC->>SV: POST query and variables
    SV-->>AC: data
    AC->>CA: normalize and write
    CA-->>UI: broadcast to watchers
```

## Choosing a client

| Need | Choice |
|---|---|
| Quick script or one call | `fetch` / `httpx` |
| Typed Python integration with subscriptions | `gql` or `ariadne-codegen` |
| General React app, rich caching | Apollo Client |
| Small bundle, simple cache | urql |
| Very large app, performance critical, you control the server | Relay |
| Non-React (Vue, Svelte, Angular) | Apollo (framework wrappers), urql, `graphql-request` |

## Common mistakes

- Not selecting `id`, so cache normalization silently fails and updates do not propagate.
- Building queries by string concatenation instead of variables.
- Treating `loading=false` as success without checking `error` and `data`.
- Forgetting `update` after create/delete mutations, leaving stale lists.
- Mismatched `keyArgs`, so each page is cached as a separate list.
- Calling `useQuery` in a loop; instead lift to one query that fetches the list.
- Over-fetching with `network-only` everywhere and losing the cache's benefit.

## Key points
- A GraphQL call is just an HTTP POST with `query`, `variables`, and optionally `operationName`; always pass values via variables.
- Check both HTTP status and the `errors` array; decide whether partial `data` is acceptable.
- Python options: raw `httpx`, `gql` (validation, subscriptions), and `ariadne-codegen` for typed clients.
- Apollo's normalized cache stores entities by `__typename:id`, so mutations that return changed objects update all views automatically.
- Creates and deletes require `update`, `refetchQueries`, or cache evict, because lists cannot be inferred.
- Optimistic responses make the UI instant and roll back on failure.
- urql favors small size and a document cache, with Graphcache for normalization.
- Relay uses colocated fragments, fragment masking, and compiler-generated artifacts, and expects Relay-style server conventions.
- GraphQL Code Generator produces typed documents so mistakes fail at build time.

## Quiz
Q: Why must you select `id` on objects when using Apollo Client?
- [ ] The server rejects queries without it
- [ ] It enables HTTP caching
- [x] The cache uses `__typename` plus `id` to normalize and update entities
- [ ] Mutations require it
Why: Without an identifier, objects cannot be shared between queries and are not updated by mutations.

Q: After a `createBook` mutation, the book list does not show the new item. What is the likely fix?
- [ ] Switch to `no-cache`
- [x] Update the cached list via `update`/`cache.modify` or use `refetchQueries`
- [ ] Add `__typename` to the mutation
- [ ] Reduce `first`
Why: The cache cannot know a new entity belongs in an existing list.

Q: Which Apollo `fetchPolicy` shows cached data immediately and then refreshes from the server?
- [ ] `cache-first`
- [ ] `no-cache`
- [x] `cache-and-network`
- [ ] `cache-only`
Why: It renders from cache and also issues a network request to update.

Q: What is the main difference between urql's default cache and Apollo's?
- [ ] urql has no cache
- [ ] urql normalizes by default, Apollo does not
- [x] urql's default is a document cache keyed by query and variables, invalidated by type
- [ ] urql only works with REST
Why: Normalization in urql comes from the optional Graphcache exchange.

Q: What does Relay's fragment masking provide?
- [ ] Hides the schema from users
- [x] A component can only access the fields declared in its own fragment
- [ ] Encrypts variables
- [ ] Merges all fragments into one query at runtime
Why: It prevents hidden coupling between components through shared data.

Q: Why use variables instead of string interpolation in operations?
- [ ] Variables are required by HTTP
- [ ] Interpolation is slower to parse
- [x] Variables avoid injection and let the server reuse parsed or persisted documents
- [ ] Variables bypass authentication
Why: Values stay data, not code, and the query text remains constant per operation.
