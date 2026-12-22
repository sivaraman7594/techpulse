<!-- part: Real-Time Scenarios -->
# Mixed Real-World Scenarios — .NET, Angular, AWS, SQL & DevOps
> From your notes · Welcome! · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A mixed bag of scenario questions across general interviews, AWS and serverless, .NET architecture and SOLID, Angular, SQL performance, testing and CI/CD, and team leadership. Answers should show reasoning and trade-offs, not only tools.

```mermaid
flowchart LR
    N["Scenario mix"] --> G["General"]
    N --> A["AWS and serverless"]
    N --> D[".NET and SOLID"]
    N --> F["Angular front end"]
    N --> Q["SQL and performance"]
    N --> T["Testing and CI/CD"]
    N --> L["Leading and coordination"]
```

### Key points
- **Serverless** fits spiky, event-driven work; watch cold starts and timeouts.
- **SOLID** keeps .NET code testable: depend on abstractions and inject them.
- **Angular scenarios** focus on performance, state and API integration.
- **SQL tuning** starts with execution plans and proper indexes.
- **Testing pyramid**: many unit tests, fewer integration tests, few end-to-end tests.
- **CI/CD** automates build, test and deploy with quality gates.
- **Leadership** answers: communicate clearly, prioritise and unblock the team.

### Quick example
```sql
-- Find a slow query: check the plan, then add a covering index
CREATE INDEX IX_Orders_Customer_Date
ON Orders (CustomerId, OrderDate) INCLUDE (Total);
-- seek on CustomerId instead of scanning the whole table
```

> [!TIP]
> For scenario questions use a simple structure: context, action, result and what you would do differently.
<!-- visual:end -->

Here is the detailed explanation of the concepts, real-world scenarios, and examples for all the questions and scenarios provided.

---

### **General Interview Questions**

#### **1. How have you built AWS/Azure serverless applications using .NET?**
*   **Concept:** Serverless means you write code without managing servers. In AWS, you use **Lambda** (compute), **API Gateway** (routing), and **DynamoDB** (database). In Azure, you use **Azure Functions**.
*   **Real Scenario:** You need to build a lightweight API to process image uploads. Instead of setting up a full EC2 VM, you create a Lambda function that triggers whenever a file is uploaded to S3, resizes it, and saves it back.
*   **Example:**
    ```csharp
    // AWS Lambda Entry Point
    public class Function {
        public string FunctionHandler(string input, ILambdaContext context) {
            return $"Processed: {input}";
        }
    }
    ```

#### **2. How would you migrate a server-based application to a serverless architecture?**
*   **Concept:** The **Strangler Fig Pattern**. You don't migrate all at once. You identify distinct features (bounded contexts) and move them one by one to serverless functions while keeping the monolith running.
*   **Real Scenario:** A legacy .NET MVC e-commerce site has a heavy "Payment" module. You extract just the payment logic into a Lambda function behind an API Gateway. The main app calls this new endpoint. Later, you extract "User Profile", and so on.

#### **3. Explain SOLID principles and how you applied them in a real project.**
*   **Concept:**
    *   **S (SRP):** A class should have one reason to change.
    *   **O (OCP):** Open for extension, closed for modification.
    *   **L (LSP):** Subtypes must be substitutable for their base types.
    *   **I (ISP):** Clients shouldn't depend on interfaces they don't use.
    *   **D (DIP):** Depend on abstractions, not concretions.
*   **Real Scenario:** You have a notification system.
    *   *Without SOLID:* A `UserService` directly creates instances of `EmailSender` and `SmsSender`. Adding a push notification requires modifying `UserService`.
    *   *With SOLID:* Create an `INotification` interface. `UserService` depends on `INotification`. You add `PushNotification` without touching `UserService`.

#### **4. How do you design RESTful APIs in .NET?**
*   **Concept:** Use standard HTTP verbs (GET, POST, PUT, DELETE) and meaningful resource-based URLs. Use correct status codes (200, 201, 400, 404).
*   **Real Scenario:** Designing a "Product" API.
*   **Example:**
    *   `GET /api/products` (List)
    *   `POST /api/products` (Create - returns 201 Created)
    *   `PUT /api/products/{id}` (Update)
    *   Use DTOs to separate internal DB models from external API contracts.

#### **5. How do you ensure clean and scalable architecture in full-stack development?**
*   **Concept:** **Layered Architecture** (Presentation -> Application -> Domain -> Infrastructure). Use Dependency Injection to decouple layers.
*   **Real Scenario:** A banking app. The front end (Angular) calls the API Layer. The API Layer calls the Service Layer (business logic). The Service Layer calls the Repository Layer (data access). If you switch databases from SQL to PostgreSQL, you only change the Infrastructure layer, not the business logic.

#### **6. How do you implement authentication and authorization in Azure/AWS-based applications?**
*   **Concept:** Use token-based authentication (JWT). In AWS, use **Cognito** or verify tokens in a Lambda Authorizer. Use **IAM Roles** for service-to-service communication.
*   **Real Scenario:** A user logs in via Cognito, receiving a JWT. The Angular app sends this token in the header. The API Gateway validates the token before passing the request to Lambda.

#### **7. Explain how Entity Framework works and its advantages.**
*   **Concept:** EF is an Object-Relational Mapper (ORM). It maps C# objects to database tables. It tracks changes to objects and generates SQL automatically.
*   **Real Scenario:** Instead of writing `INSERT INTO Users...`, you write `context.Users.Add(user); context.SaveChanges();`.
*   **Advantage:** Developer productivity, LINQ support (filtering in C#), and migrations for DB version control.

#### **8. How do you optimize SQL queries for performance?**
*   **Concept:** Use **Indexing** for columns used in WHERE clauses. Avoid `SELECT *`. Analyze **Execution Plans**.
*   **Real Scenario:** A search query on a "Users" table by "Email" is slow. You check the execution plan and see a "Table Scan". You add a Non-Clustered Index on the Email column. The plan changes to an "Index Seek", and the query drops from 2s to 10ms.

#### **9. What is your approach to unit testing in .NET?**
*   **Concept:** Use **AAA Pattern** (Arrange, Act, Assert). Mock external dependencies (DB, APIs) using frameworks like **Moq**.
*   **Real Scenario:** Testing a `PriceCalculator`.
    *   *Arrange:* Mock a `IDiscountService` to return 10%.
    *   *Act:* Call `calculator.Calculate(100)`.
    *   *Assert:* Result is 90.

#### **10. Explain Test-Driven Development (TDD).**
*   **Concept:** Write a failing test first (Red), write the minimum code to pass (Green), then clean up the code (Refactor).
*   **Real Scenario:** You need to create a "Login" feature.
    1.  **Red:** Write a test `Login_ShouldReturnFalse_IfPasswordIsWrong`. It fails because the method doesn't exist.
    2.  **Green:** Write the Login method with simple logic. Test passes.
    3.  **Refactor:** Add hashing and DB checks.

#### **11. How do you implement Continuous Integration and Build Management?**
*   **Concept:** Automate the pipeline so that every code push triggers a build, runs tests, and creates an artifact. Tools: Azure DevOps, GitHub Actions.
*   **Real Scenario:** A developer commits code to `main`.
    1.  Pipeline triggers `dotnet build`.
    2.  Pipeline triggers `dotnet test`.
    3.  If tests pass, it publishes a `.zip` artifact.
    4.  It deploys to AWS Lambda.

#### **12. How do you handle error handling and logging in AWS serverless apps?**
*   **Concept:** Use **structured logging** (JSON format) to CloudWatch. Use **Dead Letter Queues (DLQ)** for failed async events.
*   **Real Scenario:** A Lambda processes orders. It fails due to a network glitch. The error (stack trace + request ID) is pushed to CloudWatch. If it's an SQS trigger, the message is moved to a DLQ after 3 retries so you can investigate later without blocking the queue.

#### **13. Describe your experience with Angular in full-stack development.**
*   **Concept:** Angular handles the UI logic. It consumes the .NET REST API. Key aspects: **Components** (UI), **Services** (HTTP calls), **RxJS** (async data handling).
*   **Real Scenario:** A dashboard component subscribes to an `Observable` provided by a `DataService`. The service fetches JSON from the .NET API. The component displays the data using `*ngFor`.

#### **14. How do you ensure responsive and user-friendly UI design?**
*   **Concept:** CSS Grid/Flexbox for layout. Media queries for different screen sizes.
*   **Real Scenario:** A sidebar layout. On desktop, it's 250px wide. On mobile, it collapses into a hamburger menu. This is handled purely by CSS media queries or Bootstrap classes like `d-none d-md-block`.

#### **15. What are design patterns you commonly use in .NET applications?**
*   **Concept:**
    *   **Repository Pattern:** Abstraction over data access.
    *   **Dependency Injection:** Decoupling dependencies.
    *   **Factory Pattern:** Creating objects without specifying exact classes.
*   **Real Scenario:** You use a `PaymentFactory` to create an instance of `StripePayment` or `PaypalPayment` based on a configuration setting, keeping the client code clean.

#### **16. How do you collaborate with architects and other developers in Agile teams?**
*   **Concept:** Regular ceremonies (Stand-ups, Retro). Use **Pull Requests** for code reviews to ensure standards.
*   **Real Scenario:** During a sprint planning, an architect suggests using a message queue. You discuss the implementation details, create a technical spike (research task), and then break the work into tickets for the developers.

#### **17. What steps do you follow during code reviews?**
*   **Concept:** Check for functionality, code style, security vulnerabilities (SQL injection), and performance.
*   **Real Scenario:** You review a PR. You notice a hardcoded connection string.
    *   *Feedback:* "Please move the connection string to `appsettings.json` or KeyVault for security."

#### **18. How do you design scalable SaaS integrations?**
*   **Concept:** Use standard protocols (REST). Implement **Rate Limiting** to protect your API. Use **Webhooks** for real-time updates.
*   **Real Scenario:** Integrating Salesforce with your app. Instead of polling Salesforce every minute (inefficient), you register a Webhook URL. When a lead is created in Salesforce, it pushes data to your endpoint.

#### **19. What deployment strategies have you used?**
*   **Concept:**
    *   **Blue-Green:** Two identical environments. Traffic switches from Blue (live) to Green (new).
    *   **Rolling:** Update instances one by one.
*   **Real Scenario:** You have a critical update. You deploy to the "Green" environment. You test it. If good, you switch the Load Balancer to point to Green. If issues arise, you switch back to Blue instantly.

#### **20. How do you mentor junior developers?**
*   **Concept:** Pair programming, explaining the "Why", and reviewing code constructively.
*   **Real Scenario:** A junior dev writes a 500-line function. Instead of rejecting it, you sit with them and demonstrate how to break it into smaller helper methods (SRP), explaining the benefits of readability.

#### **21. Explain Dependency Injection in .NET Core.**
*   **Concept:** The built-in IoC container manages object creation.
    *   **Transient:** Created every time requested.
    *   **Scoped:** Created once per HTTP request.
    *   **Singleton:** Created once for the app lifetime.
*   **Real Scenario:** You register a `DbContext` as `Scoped` so that within one API call, all repositories share the same database context instance.

#### **22. How do you handle performance optimization in serverless systems?**
*   **Concept:** Reduce **Cold Starts**. Minimize package size.
*   **Real Scenario:** Your C# Lambda takes 5 seconds to start (Cold Start). You optimize by moving to Native AOT, removing unused NuGet packages, and enabling **Provisioned Concurrency** to keep instances warm for critical low-latency paths.

#### **23. What is your experience with Git workflows?**
*   **Concept:** Feature Branch Workflow. Create a branch -> Code -> Pull Request -> Merge.
*   **Real Scenario:** You need to fix a bug. You create a branch `fix/login-error`. You commit changes. You push to GitHub and open a PR. After approval, you merge into `develop`.

#### **24. How do you ensure end-to-end testing in SDLC?**
*   **Concept:** Test the full flow (UI -> API -> DB). Tools: Selenium, Playwright.
*   **Real Scenario:** An E2E test script opens a browser, navigates to the login page, enters credentials, clicks login, and asserts that the dashboard page appears.

#### **25. How do you document technical deliverables?**
*   **Concept:** **Swagger** for API endpoints. Architecture diagrams (Visio/Lucidcharts). README files for setup instructions.
*   **Real Scenario:** A new developer joins. They look at the `README.md` to run the project locally and check Swagger to understand the available API endpoints without asking you questions.

---

### **🔹 AWS & Serverless Architecture Scenarios**

#### **1. Migrating Monolithic .NET App to AWS Serverless.**
*   **Scenario:** You have a large legacy app.
*   **Approach:** Use the **Strangler Fig** pattern.
    *   **Step 1:** Set up an API Gateway in front of the monolith.
    *   **Step 2:** Identify the "Reporting" module. Extract it into a Lambda function.
    *   **Step 3:** Route traffic for `/api/reports` to the new Lambda, route everything else to the monolith.
    *   **Step 4:** Repeat for other modules until the monolith is gone.

#### **2. Slow Response Times in Lambda.**
*   **Scenario:** Users face lag. Investigation reveals **Cold Starts** (Lambda initialization time) or Database connection latency.
*   **Solution:**
    1.  Enable **Provisioned Concurrency** for critical functions (keeps them warm).
    2.  Use **RDS Proxy** to manage DB connections efficiently (opening a connection inside Lambda is expensive).
    3.  Increase memory allocation (often improves CPU speed too).

#### **3. Exceeding AWS Budget.**
*   **Scenario:** Cost spikes.
*   **Solution:**
    1.  Check **CloudWatch Metrics** to see which function runs longest/most often.
    2.  **Optimization:** Reduce memory if unused, or optimize code execution time.
    3.  **S3 Lifecycle Policies:** Move old logs to cheaper storage tiers.
    4.  Set up **AWS Budgets** alerts to notify at 80% usage.

#### **4. Integrating Third-Party SaaS with Rate Limits.**
*   **Scenario:** You need to call an API that only allows 10 requests/second, but your app bursts 100 requests.
*   **Solution:** Use a **Queue (SQS)**.
    *   Your app pushes requests to SQS.
    *   A Lambda function reads from the queue with a **Reserved Concurrency** limit of 8.
    *   This ensures you never hit the third-party limit. Implement exponential backoff for retries.

#### **5. Production Lambda Permission Issues.**
*   **Scenario:** Function returns "Access Denied".
*   **Troubleshooting:**
    1.  Check the **Execution Role** attached to the Lambda in IAM.
    2.  Ensure it has the specific policy (e.g., `s3:PutObject`).
    3.  Use **IAM Policy Simulator** to test if the role actually allows the action.

---

### **🔹 .NET / Architecture / SOLID Scenarios**

#### **6. Refactoring Tightly Coupled Code (SOLID).**
*   **Scenario:** Adding a "SMS" notification requires modifying the `OrderService`.
*   **Fix:** Apply **Dependency Inversion Principle**.
    *   Create `INotificationSender`.
    *   Implement `EmailSender` and `SmsSender`.
    *   `OrderService` depends on `INotificationSender`. You can now inject any sender without changing `OrderService`.

#### **7. Services Directly Accessing Database.**
*   **Scenario:** Business logic is mixed with SQL queries in Controllers.
*   **Fix:** Introduce **Repository Pattern**.
    *   Create `IUserRepository` with `GetUser()`.
    *   Controller calls `IUserRepository`.
    *   This separates data access from logic and makes unit testing easier (you can mock the repository).

#### **8. Supporting New Payment Provider (Open/Closed Principle).**
*   **Scenario:** App supports PayPal, needs to add Stripe.
*   **Fix:**
    *   Create `IPaymentProcessor`.
    *   Implement `StripeProcessor`.
    *   Register it in DI container.
    *   The checkout logic remains untouched; it just calls `ProcessPayment()` on the interface.

#### **9. Logic Inside Controllers.**
*   **Scenario:** Controller has 200 lines of business logic.
*   **Correction:** Move logic to a **Service Layer** (`OrderService`).
    *   Controller should just receive the Request, call the Service, and return the Response.
    *   Keeps controllers lean and focused on HTTP concerns.

#### **10. Highly Scalable REST API (10x Traffic).**
*   **Scenario:** Preparing for Black Friday.
*   **Decisions:**
    1.  **Statelessness:** Ensure API stores no session state on the server (use Redis for state).
    2.  **Caching:** Use Redis or CloudFront for read-heavy endpoints.
    3.  **Async Processing:** For long tasks (invoicing), push to a queue (SQS) and let a background worker handle it. Don't block the HTTP request.

---

### **🔹 Angular / Front-End Scenarios**

#### **11. Slow Angular Application.**
*   **Scenario:** App takes 10s to load.
*   **Fix:**
    *   **Lazy Loading:** Load the "Admin" module only when the admin route is clicked.
    *   **OnPush Strategy:** Stop checking the entire tree for changes on every click.
    *   **Bundle Analysis:** Remove unused libraries.

#### **12. Duplicating API Calls.**
*   **Scenario:** Two components on the same page call `GetUser()` separately.
*   **Fix:** Use a **Shared Service** with RxJS `shareReplay`.
    ```typescript
    // Service
    getUser() {
      return this.http.get(url).pipe(shareReplay(1));
    }
    ```
    This caches the result, so the second subscriber gets the cached data without a new HTTP call.

#### **13. Dynamic UI Based on User Roles.**
*   **Scenario:** Show "Edit" button only for Admins.
*   **Implementation:**
    *   Store user role in a Service upon login.
    *   Create a structural directive `*appHasRole="'Admin'"`.
    *   Use it in HTML: `<button *appHasRole="'Admin'">Edit</button>`.

---

### **SQL & Performance Scenarios**

#### **14. Critical Report Query Optimization.**
*   **Scenario:** 45s query.
*   **Steps:**
    1.  `EXPLAIN ANALYZE`: Identify full table scans.
    2.  **Add Indexes:** On filtered columns (Date, Status).
    3.  **Refactor:** Avoid `SELECT *`. Retrieve only needed columns.
    4.  **Partitioning:** If the table has 100M rows, partition by year.

#### **15. Database Under Heavy Load.**
*   **Scenario:** Too many connections from Lambda.
*   **Solution:**
    *   **RDS Proxy:** Manages a pool of connections so Lambda doesn't open/close a connection per invocation (which exhausts DB limits).
    *   **Caching:** Cache read data in Redis so DB isn't hit.

---

### **Testing / DevOps / CI-CD Scenarios**

#### **16. Production Bug Escaped Tests.**
*   **Scenario:** Unit tests passed, but the app crashed due to integration failure.
*   **Improvement:**
    *   Implement **Integration Tests** (test API + DB together).
    *   Add **Contract Tests** to ensure API schemas match.
    *   Mock external services in unit tests, but verify integration in a staging environment.

#### **17. Slow CI Pipeline.**
*   **Scenario:** Build takes 40 mins.
*   **Optimization:**
    *   **Caching:** Cache `node_modules` and NuGet packages.
    *   **Parallelism:** Run front-end and back-end tests simultaneously.
    *   **Incremental Builds:** Only build what changed.

#### **18. Introducing TDD.**
*   **Scenario:** Developers resist writing tests first.
*   **Approach:**
    *   Start with **New Features** only. Don't force retroactive TDD on old code.
    *   Demo a session: Show how TDD helps design the API interface before writing logic.
    *   Show how it reduces debugging time later.

---

### **Leading and Coordination Scenarios**

#### **19. Architectural Disagreement.**
*   **Scenario:** Microservices vs Monolith.
*   **Resolution:**
    *   Facilitate a meeting.
    *   Analyze trade-offs: Team size, deployment speed, complexity.
    *   Decision: "Start with a Modular Monolith. It is cheaper and simpler. We can split microservices later if specific modules need independent scaling."

#### **20. Deadline Risk.**
*   **Scenario:** Technical complexity is slowing progress.
*   **Action:**
    *   Communicate early to stakeholders.
    *   **Prioritize:** Cut "nice-to-have" features (Gold plating).
    *   Focus on MVP (Minimum Viable Product) for the release.

#### **21. Junior Developer Mentorship.**
*   **Scenario:** Junior writes non-performant code (e.g., N+1 queries).
*   **Action:**
    *   **Pair Program:** Sit with them and refactor the code together.
    *   Explain the concept of N+1 queries and show the SQL log.
    *   Set up a checklist for PRs (Performance, Security, Clean Code).

<!-- examples:start -->
## More examples & practice

The note answers most scenario questions in words. These examples turn six of them into code you can run or adapt: an SQS-driven Lambda, the Open/Closed principle with DI, an N+1 query fix, a CI pipeline, a role directive and a Moq unit test.

### Example 1 — Rate-limited SaaS calls with SQS, a Lambda and a dead-letter queue
The partner API allows about 10 requests per second, but your app bursts 100. The note says: queue the requests, cap Lambda concurrency, and retry. This handler reports only the failed messages, so successful ones are not retried.
```csharp
using System.Text;
using Amazon.Lambda.Core;
using Amazon.Lambda.SQSEvents;

[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace PartnerSync;

public class Function
{
    // Static: reused across warm invocations (cheaper, avoids socket exhaustion)
    private static readonly HttpClient Http = new() { BaseAddress = new Uri("https://api.partner.example/") };

    public async Task<SQSBatchResponse> Handler(SQSEvent evt, ILambdaContext ctx)
    {
        var failures = new List<SQSBatchResponse.BatchItemFailure>();

        foreach (var record in evt.Records)
        {
            try
            {
                using var content = new StringContent(record.Body, Encoding.UTF8, "application/json");
                using var response = await Http.PostAsync("leads", content);
                response.EnsureSuccessStatusCode();
            }
            catch (Exception ex)
            {
                ctx.Logger.LogLine($"{{\"level\":\"error\",\"messageId\":\"{record.MessageId}\",\"error\":\"{ex.Message}\"}}");
                failures.Add(new SQSBatchResponse.BatchItemFailure { ItemIdentifier = record.MessageId });
            }
        }

        return new SQSBatchResponse { BatchItemFailures = failures };
    }
}
```
Wire it up with the AWS CLI (cap concurrency at 8, report partial failures, send to a DLQ after 3 receives):
```bash
aws lambda put-function-concurrency \
  --function-name partner-sync --reserved-concurrent-executions 8

aws lambda create-event-source-mapping \
  --function-name partner-sync \
  --event-source-arn arn:aws:sqs:eu-west-1:123456789012:partner-queue \
  --batch-size 10 \
  --function-response-types ReportBatchItemFailures

# redrive.json
# { "RedrivePolicy": "{\"deadLetterTargetArn\":\"arn:aws:sqs:eu-west-1:123456789012:partner-dlq\",\"maxReceiveCount\":\"3\"}" }
aws sqs set-queue-attributes \
  --queue-url https://sqs.eu-west-1.amazonaws.com/123456789012/partner-queue \
  --attributes file://redrive.json
```
**Why it matters:** Concurrency 8 limits parallel calls, not exact requests per second. If each call is fast, you can still exceed 10 per second, so add a delay or a client-side limiter when the partner limit is strict.

### Example 2 — Open/Closed principle with DI: add Stripe without touching checkout
The app supports PayPal and now needs Stripe. The checkout code must not change. Register every processor against the same interface and let DI inject all of them.
```csharp
// Program.cs (.NET 8 minimal API)
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddScoped<IPaymentProcessor, PayPalProcessor>();
builder.Services.AddScoped<IPaymentProcessor, StripeProcessor>();   // the ONLY line added for Stripe
builder.Services.AddScoped<CheckoutService>();

var app = builder.Build();

app.MapPost("/checkout/{provider}", async (string provider, decimal amount, CheckoutService checkout) =>
{
    try
    {
        return Results.Ok(await checkout.PayAsync(provider, amount));
    }
    catch (NotSupportedException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

app.Run();

public record PaymentResult(bool Success, string Reference);

public interface IPaymentProcessor
{
    string Name { get; }
    Task<PaymentResult> ChargeAsync(decimal amount);
}

public class PayPalProcessor : IPaymentProcessor
{
    public string Name => "paypal";
    public Task<PaymentResult> ChargeAsync(decimal amount) =>
        Task.FromResult(new PaymentResult(true, $"pp-{Guid.NewGuid():N}"[..11]));
}

public class StripeProcessor : IPaymentProcessor
{
    public string Name => "stripe";
    public Task<PaymentResult> ChargeAsync(decimal amount) =>
        Task.FromResult(new PaymentResult(true, $"st-{Guid.NewGuid():N}"[..11]));
}

// Closed for modification: this class never changes when a provider is added
public class CheckoutService(IEnumerable<IPaymentProcessor> processors)
{
    public Task<PaymentResult> PayAsync(string provider, decimal amount)
    {
        var processor = processors.FirstOrDefault(p =>
            p.Name.Equals(provider, StringComparison.OrdinalIgnoreCase))
            ?? throw new NotSupportedException($"Unknown payment provider '{provider}'.");

        return processor.ChargeAsync(amount);
    }
}
```
```text
POST /checkout/stripe?amount=49.90
200 OK   {"success":true,"reference":"st-3f9a1c0b"}

POST /checkout/klarna?amount=49.90
400      {"error":"Unknown payment provider 'klarna'."}
```
**Why it matters:** OCP is easy to say and easy to prove: adding a provider is one new class and one registration line.

### Example 3 — Fixing an N+1 query in EF Core (junior developer mentoring scenario)
A report loops over customers and runs one query per customer. With 500 customers that is 501 round trips. Sample tables: `Customers(CustomerId, Name, City)` and `Orders(OrderId, CustomerId, OrderDate, Amount)`.
```csharp
// BAD: 1 query for customers + 1 query per customer (N+1)
var customers = await db.Customers.Where(c => c.City == "Leeds").ToListAsync();
foreach (var c in customers)
{
    var total = await db.Orders
        .Where(o => o.CustomerId == c.CustomerId)
        .SumAsync(o => o.Amount);
    Console.WriteLine($"{c.Name}: {total}");
}

// GOOD: one query, the database does the summing
var report = await db.Customers
    .Where(c => c.City == "Leeds")
    .Select(c => new { c.Name, Total = c.Orders.Sum(o => o.Amount) })
    .ToListAsync();
```
EF Core 8 turns the good version into a single statement (visible with `LogTo(Console.WriteLine)`):
```sql
SELECT [c].[Name], COALESCE((
    SELECT SUM([o].[Amount])
    FROM [Orders] AS [o]
    WHERE [c].[CustomerId] = [o].[CustomerId]), 0.0) AS [Total]
FROM [Customers] AS [c]
WHERE [c].[City] = N'Leeds';

-- Support it with an index so the subquery is a seek, not a scan
CREATE INDEX IX_Orders_CustomerId ON Orders (CustomerId) INCLUDE (Amount);
```
| Name | Total |
|---|---|
| Asha | 200.00 |
| Ben | 50.00 |

**Why it matters:** Show the junior the SQL log, not just the C#. Seeing 501 statements become 1 teaches the lesson faster than any explanation.

### Example 4 — A CI pipeline with caching and parallel jobs (GitHub Actions)
The build takes 40 minutes. The note suggests caching, parallelism and building only what is needed. Here the back end and front end build and test at the same time, and deploy runs only after both pass on `main`.
```yaml
name: ci
on:
  push:
    branches: [main]
  pull_request:

jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: 8.0.x
      - uses: actions/cache@v4
        with:
          path: ~/.nuget/packages
          key: nuget-${{ runner.os }}-${{ hashFiles('**/*.csproj') }}
          restore-keys: nuget-${{ runner.os }}-
      - run: dotnet build --configuration Release
      - run: dotnet test --configuration Release --no-build
      - run: dotnet publish src/Api -c Release -o publish
      - uses: actions/upload-artifact@v4
        with:
          name: api
          path: publish

  frontend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: client
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
          cache-dependency-path: client/package-lock.json
      - run: npm ci
      - run: npm test -- --watch=false
      - run: npm run build

  deploy:
    needs: [backend, frontend]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      id-token: write
      contents: read
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: api
          path: publish
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/github-deploy
          aws-region: eu-west-1
      - run: |
          cd publish && zip -r ../api.zip .
          aws lambda update-function-code --function-name partner-sync --zip-file fileb://../api.zip
```
**Why it matters:** `backend` and `frontend` have no `needs`, so they run in parallel and the total time is the slower of the two, not the sum. Using an OIDC role means no long-lived AWS keys are stored in GitHub.

### Example 5 — Show a button only to admins with a standalone directive and signals
The note describes `*appHasRole="'Admin'"` but gives no code. This version (Angular 17.1+) reacts when the user's roles change, for example after a token refresh.
```ts
import { Directive, Injectable, TemplateRef, ViewContainerRef, effect, inject, input, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _roles = signal<string[]>([]);
  readonly roles = this._roles.asReadonly();

  setRoles(roles: string[]) { this._roles.set(roles); }
  hasRole(role: string) { return this._roles().includes(role); }
}

@Directive({ selector: '[appHasRole]', standalone: true })
export class HasRoleDirective {
  private readonly template = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly container = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);
  private shown = false;

  // The structural directive microsyntax *appHasRole="'Admin'" binds to this input
  readonly appHasRole = input.required<string>();

  constructor() {
    effect(() => {
      const allowed = this.auth.roles().includes(this.appHasRole());
      if (allowed && !this.shown) {
        this.container.createEmbeddedView(this.template);
        this.shown = true;
      } else if (!allowed && this.shown) {
        this.container.clear();
        this.shown = false;
      }
    });
  }
}
```
```html
<!-- imports: [HasRoleDirective] in the standalone component -->
<button *appHasRole="'Admin'">Edit</button>

<!-- For a one-off check the built-in control flow is enough -->
@if (auth.hasRole('Admin')) {
  <button>Delete</button>
}
```
```text
auth.setRoles(['User'])           -> no buttons rendered
auth.setRoles(['User', 'Admin'])  -> Edit and Delete appear, no reload needed
```
> [!WARNING]
> Hiding a button is only a UX feature. The API must still check the role on every request.

### Example 6 — A unit test with the AAA pattern and Moq
The note's `PriceCalculator` example in full: arrange a mocked discount service, act, assert, and verify the interaction.
```csharp
using Moq;
using Xunit;

public interface IDiscountService
{
    decimal GetDiscountRate(string customerId);
}

public class PriceCalculator(IDiscountService discounts)
{
    public decimal Calculate(string customerId, decimal price) =>
        price - price * discounts.GetDiscountRate(customerId);
}

public class PriceCalculatorTests
{
    [Fact]
    public void Calculate_AppliesTenPercentDiscount()
    {
        // Arrange
        var discounts = new Mock<IDiscountService>();
        discounts.Setup(d => d.GetDiscountRate("c-1")).Returns(0.10m);
        var sut = new PriceCalculator(discounts.Object);

        // Act
        var result = sut.Calculate("c-1", 100m);

        // Assert
        Assert.Equal(90m, result);
        discounts.Verify(d => d.GetDiscountRate("c-1"), Times.Once);
    }

    [Theory]
    [InlineData(0.0, 100, 100)]
    [InlineData(0.5, 80, 40)]
    public void Calculate_HandlesDifferentRates(double rate, int price, int expected)
    {
        var discounts = new Mock<IDiscountService>();
        discounts.Setup(d => d.GetDiscountRate(It.IsAny<string>())).Returns((decimal)rate);

        var result = new PriceCalculator(discounts.Object).Calculate("any", price);

        Assert.Equal(expected, result);
    }
}
```
```text
dotnet test
Passed!  - Failed: 0, Passed: 3, Skipped: 0, Total: 3
```
**Why it matters:** Because `PriceCalculator` depends on an interface (DIP), the test needs no database or network and runs in milliseconds.

### Practice
1. In the SQS scenario, which setting moves a message to the dead-letter queue after 3 failed attempts?
   **Answer:** `maxReceiveCount` in the source queue's `RedrivePolicy` (set to `3`), pointing at the DLQ with `deadLetterTargetArn`.
2. Register `AppDbContext` so all repositories in one HTTP request share the same instance. Which lifetime is it, and what is the call?
   **Answer:** Scoped. `builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(connectionString));` registers it as scoped by default.
3. Two components call `getUser()` and fire two HTTP requests. Fix the service.
   **Answer:**
   ```ts
   private user$ = this.http.get<User>('/api/user').pipe(shareReplay(1));
   getUser() { return this.user$; }
   ```
<!-- examples:end -->
