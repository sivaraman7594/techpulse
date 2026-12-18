# FastAPI scenario interview questions

### One endpoint is slow and the whole service stops responding while it runs. What do you do?
<!-- level: intermediate; kind: scenario; ref: https://fastapi.tiangolo.com/async/ -->
Observe: latency rises on every route, not just one, and CPU is low. Health checks time out while a particular request is in flight. That pattern points to a blocked event loop.

Diagnose: find the endpoint and check whether it is `async def` and calls a blocking function such as `requests.get`, a sync database driver, `time.sleep` or heavy parsing. Enable asyncio debug mode (slow callback warnings) or sample with py-spy to see the loop thread stuck in that call.

Fix: if all I/O has async libraries, switch to them; otherwise change the endpoint to `def` so it runs in the thread pool, or wrap the call with `run_in_threadpool`. For CPU-heavy work, use a process pool or queue.

```python
@app.get("/export")
def export():      # thread pool, loop stays free
    return build_report()
```

Prevent: lint for blocking calls in async code, add a loop-lag metric, and load test new endpoints.

- Pitfall: raising the worker count hides the symptom without fixing it.
- Interview tip: separate I/O-bound from CPU-bound in your diagnosis.

### Requests start failing with "QueuePool limit reached" or timeouts getting a connection. How do you respond?
<!-- level: advanced; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/sql-databases/ -->
Observe: errors such as `TimeoutError: QueuePool limit of size 5 overflow 10 reached`, rising latency, and database connection count at its ceiling.

Diagnose: check pool settings and count connections per worker times replicas against the server limit. Look for sessions that are never released: a dependency without `yield` cleanup, a session held during a slow external HTTP call, or a background task reusing the request's session after it closed. Query the database for long `idle in transaction` sessions.

Fix: ensure every session comes from a `yield` dependency with a context manager, release the connection before calling slow third parties, and keep transactions short. Size `pool_size` and `max_overflow` from the budget, and set `pool_pre_ping` and `pool_recycle`.

Prevent: export pool checked-out metrics, alert at 80 percent, and put PgBouncer or a similar pooler in front when replicas scale up.

- Pitfall: simply raising pool size shifts the failure to the database.
- Interview tip: show the arithmetic of workers times pool size.

### Mobile clients report 422 Unprocessable Entity errors that you cannot reproduce. How do you investigate?
<!-- level: basic; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/handling-errors/ -->
Observe: a spike in 422 responses after an app release; the 422 body lists `loc`, `msg` and `type` for each failing field.

Diagnose: log the validation error details and the request ID, not the sensitive body. Common causes are a field renamed or missing in the new client, strings sent where integers are expected, `null` for a non-optional field, wrong `Content-Type` (form instead of JSON), and trailing-slash redirects dropping the body. Compare client payloads with the OpenAPI schema.

Fix: correct the client, or loosen the model deliberately (optional with default, alias, a `field_validator(mode="before")` for known legacy formats). Return a friendlier error envelope via a `RequestValidationError` handler.

Prevent: generate client types from OpenAPI, add contract tests, and version breaking changes.

- Pitfall: relaxing validation to silence errors can admit bad data.
- Interview tip: read `loc` first; it names the exact location of the failure.

### Memory usage of the service grows steadily until pods are OOM-killed. What is your approach?
<!-- level: advanced; kind: scenario; ref: https://fastapi.tiangolo.com/deployment/server-workers/ -->
Observe: a sawtooth or monotonic rise in RSS per worker, restarts correlating with traffic, no change in request rate.

Diagnose: separate a true leak from normal growth. Take heap snapshots with `tracemalloc` or use memray at intervals and diff them. Frequent culprits: unbounded in-process caches or dicts keyed by user, global lists collecting results, large responses built in memory, uploads read fully into `bytes`, new HTTP clients or engines created per request, and background tasks holding references.

Fix: bound caches (`cachetools` TTL/LRU or Redis), stream large payloads, reuse clients created in lifespan, and close resources. As a safety net configure Gunicorn `--max-requests` with jitter so workers recycle.

Prevent: set memory limits and alerts, run soak tests, and review any module-level mutable state.

- Pitfall: recycling workers masks a leak but does not remove it.
- Interview tip: remember that every worker holds its own copy of loaded models.

### Users randomly get 401 on valid tokens, or stay logged in after logout. How do you debug authentication?
<!-- level: intermediate; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/ -->
Observe: intermittent 401 for some users, or access that continues after logout or role removal.

Diagnose for the 401: compare the token `exp` with server time; clock skew across hosts is a classic. Check that all replicas share the same signing key (a key set per instance fails randomly with round-robin balancing), the `aud` and `iss` claims, and whether a proxy strips the `Authorization` header. For lingering access: JWTs are stateless, so they remain valid until expiry.

Fix: sync clocks, allow small leeway, centralise key configuration with key rotation through a JWKS, and use short access tokens with refresh tokens. For logout or revocation, keep a denylist of token IDs or a per-user token version checked in `get_current_user`.

Prevent: add tests with expired, tampered and wrong-audience tokens, and log the reason for each rejection (not the token itself).

- Pitfall: long-lived access tokens make revocation impractical.
- Interview tip: name the trade-off between stateless speed and revocation.

### Traffic doubles and p95 latency climbs. How do you scale a FastAPI service?
<!-- level: intermediate; kind: scenario; ref: https://fastapi.tiangolo.com/deployment/docker/ -->
Observe: CPU and latency rise together, or latency rises with CPU flat (downstream bottleneck).

Diagnose: use metrics and traces to split time between app code, database, cache and third-party calls. Check the event loop lag, worker saturation, and database CPU and connections. Scaling the app is useless if the database is the limiter.

Fix: scale horizontally with replicas behind a load balancer (one Uvicorn process per container, count from CPU), add autoscaling on CPU or request concurrency, and make the app stateless by moving sessions and caches to Redis. Reduce work: cache hot reads, add database indexes, paginate, compress, and move slow jobs to a queue. Add read replicas for heavy reads.

Prevent: run load tests before launches, define SLOs, and set sensible timeouts and circuit breakers on outbound calls.

- Pitfall: in-memory state such as local caches or rate limiters becomes inconsistent across replicas.
- Interview tip: always ask where the time goes before adding hardware.

### Users upload 2 GB videos and the API times out or runs out of memory. How do you redesign it?
<!-- level: intermediate; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/request-files/ -->
Observe: 502 or 504 errors on large uploads, memory spikes, workers killed during uploads, and slow requests tying up workers.

Diagnose: the endpoint probably takes `bytes` or reads the whole `UploadFile`, then processes synchronously. Proxy limits (`client_max_body_size`, timeouts) also cut requests off.

Fix: best design is direct-to-storage upload. The API returns a pre-signed URL (or multipart upload URLs), the client uploads straight to object storage, and a storage event triggers processing in a worker. If the API must receive the file, stream it in chunks to disk or storage, enforce a size cap, and return 202 with a job id.

```python
@app.post("/videos", status_code=202)
async def start(meta: VideoMeta):
    return {"upload_url": presign(meta), "job_id": new_job()}
```

Prevent: validate type and size, virus scan asynchronously, and support resumable uploads.

- Pitfall: trusting `Content-Length` alone; enforce the cap while streaming.
- Interview tip: keep the API out of the data path for large objects.

### You are asked to migrate a Flask application to FastAPI. How do you plan it?
<!-- level: advanced; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/bigger-applications/ -->
Observe: the Flask app is large, in production, with extensions (Flask-SQLAlchemy, Flask-Login, Marshmallow) and sync code.

Diagnose: decide whether migration pays off: typed validation, OpenAPI, and async I/O are the benefits; risk is a long freeze. Inventory routes, extensions, global `request` and `g` usage, and blocking libraries.

Fix: migrate incrementally. Run both apps behind a gateway routing by path, or mount the Flask app inside FastAPI with `WSGIMiddleware` while moving routes one by one. Start with new or read-only endpoints. Replace Marshmallow schemas with Pydantic, `g` and `request` globals with dependencies, Flask-Login with an auth dependency. Keep endpoints as plain `def` at first so blocking code remains safe, and adopt async gradually.

Prevent: write characterisation tests against the old API first and replay them against the new one, and compare responses in a shadow-traffic phase.

- Pitfall: converting everything to `async def` without async libraries makes things slower.
- Interview tip: stress contract tests and incremental rollout.

### A third-party API call inside your endpoint sometimes hangs and requests pile up. What do you change?
<!-- level: intermediate; kind: scenario; ref: https://fastapi.tiangolo.com/advanced/events/ -->
Observe: in-flight requests and latency grow whenever the partner is degraded; workers all waiting.

Diagnose: look at traces for the outbound call duration. Typical cause is no timeout (httpx and requests defaults differ) and a client created per request, so connections are not reused and nothing limits concurrency.

Fix: create one `httpx.AsyncClient` in lifespan with explicit connect and read timeouts, connection limits, and bounded retries with jitter for idempotent calls. Add a circuit breaker so failures return fast, and a fallback or cached value where acceptable. Use `asyncio.timeout` around the whole operation, and return 503 with a clear message.

```python
client = httpx.AsyncClient(timeout=httpx.Timeout(5.0, connect=2.0),
                           limits=httpx.Limits(max_connections=50))
```

Prevent: set a time budget per request, and test with fault injection.

- Pitfall: retrying non-idempotent POST calls can duplicate charges.
- Interview tip: always ask what the timeout is on every outbound call.

### Some responses leak internal fields such as password hashes or internal IDs. How do you fix and prevent it?
<!-- level: basic; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/response-model/ -->
Observe: a security report or log sample shows `hashed_password` in a JSON response.

Diagnose: the endpoint returns an ORM object or a model with all fields, with no `response_model`, or returns a `JSONResponse` or dict directly that bypasses filtering. Check other endpoints for the same pattern.

Fix: define a dedicated output model with only the public fields and set `response_model` (or the return annotation). Use `from_attributes=True` for ORM objects. Rotate affected credentials if the exposure was real and notify as policy requires.

```python
@app.get("/users/{id}", response_model=UserPublic)
async def read(id: int, db: DB): return await db.get(User, id)
```

Prevent: separate In, Out and DB models by convention, add a test that asserts forbidden keys never appear in responses, and review any endpoint returning raw `Response` objects.

- Pitfall: `response_model_exclude` lists are blacklists and fail when someone adds a new sensitive field.
- Interview tip: prefer allow-lists through explicit output models.

### A scheduled task and background tasks sometimes run twice after scaling to several replicas. What is happening?
<!-- level: advanced; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/background-tasks/ -->
Observe: duplicate emails or double processing, started after replicas went from one to four.

Diagnose: a scheduler such as APScheduler was started in `lifespan` or at import, so every worker in every replica starts its own copy. Also check for retries by a load balancer or client that resend a POST, which executes background tasks again.

Fix: move scheduling out of the web processes into a single dedicated worker or a Kubernetes CronJob. For queue-driven work, use a broker with acknowledgements and make handlers idempotent using a unique job key stored in the database. For request retries, support an `Idempotency-Key` header.

Prevent: treat the web tier as stateless and disposable, use distributed locks only where unavoidable, and test with at least two instances locally.

- Pitfall: a lock held in process memory protects nothing across replicas.
- Interview tip: idempotency is the general answer to at-least-once delivery.

### CORS errors appear in the browser although the API works from curl. How do you resolve them?
<!-- level: basic; kind: scenario; ref: https://fastapi.tiangolo.com/tutorial/cors/ -->
Observe: the browser console reports a blocked cross-origin request or failed preflight; curl and Postman succeed because they do not enforce CORS.

Diagnose: inspect the `OPTIONS` preflight in the network tab. Check the `Origin`, the allowed methods and headers, and whether credentials are used. With cookies, `Access-Control-Allow-Origin: *` is rejected. Errors raised before CORS middleware or a proxy returning its own 502 also lack CORS headers, which looks like a CORS failure.

Fix: add `CORSMiddleware` with explicit origins, methods and headers, and `allow_credentials=True` only with explicit origins. Ensure the proxy forwards `OPTIONS`.

```python
app.add_middleware(CORSMiddleware, allow_origins=["https://app.example.com"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
```

Prevent: configure origins per environment from settings and test preflight in CI.

- Pitfall: reflecting any origin with credentials enabled is a security hole.
- Interview tip: CORS is a browser rule, not server security.

### Latency is fine in tests but p99 spikes in production for an endpoint using a machine-learning model. What do you do?
<!-- level: advanced; kind: scenario; ref: https://fastapi.tiangolo.com/advanced/events/ -->
Observe: occasional multi-second responses, particularly after deploys or scale-out, and loop lag during inference.

Diagnose: check whether the model loads lazily on first request (cold start inside the request path), whether inference runs inside `async def` and blocks the loop, and whether several workers compete for the same CPU or GPU. Review batch sizes and memory pressure causing swapping.

Fix: load the model in lifespan and run a warm-up inference before readiness passes. Run inference in a thread or process pool (`run_in_threadpool`, or a dedicated inference service such as a model server) so the loop stays free. Limit concurrency with a semaphore, batch requests if the model benefits, and return 429 or 503 when saturated rather than queueing indefinitely.

Prevent: add readiness probes tied to model load, and track queue depth and inference duration separately from request latency.

- Pitfall: multiplying workers multiplies model memory.
- Interview tip: distinguish cold-start, queueing and compute latency.
