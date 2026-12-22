<!-- part: Interview Q&A & Cloud Comparisons -->
# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A side-by-side comparison of Azure and AWS for hosting .NET Core. Azure is tightly integrated with the Microsoft stack and Entra ID; AWS offers granular primitives and the broadest catalogue. Both can run .NET well, so the decision is ecosystem fit, team skills and cost.

```mermaid
flowchart LR
    subgraph AZ["Azure"]
        A1["App Service"]
        A2["Azure SQL"]
        A3["Service Bus"]
        A4["Entra ID"]
    end
    subgraph AW["AWS"]
        W1["Elastic Beanstalk / ECS"]
        W2["RDS"]
        W3["SQS and SNS"]
        W4["IAM and Cognito"]
    end
    A1 ---|"equivalent"| W1
    A2 ---|"equivalent"| W2
    A3 ---|"equivalent"| W3
    A4 ---|"equivalent"| W4
```

### Key points
- **Integration** - Azure has first-class Visual Studio and .NET support.
- **Philosophy** - Azure is managed and opinionated; AWS is granular and flexible.
- **Identity** - Entra ID and Managed Identity versus IAM roles and Cognito.
- **Hosting** - App Service versus Elastic Beanstalk, ECS or Lambda.
- **Messaging** - Service Bus versus SQS and SNS.
- **Learning curve** - gentler on Azure for Microsoft shops.
- **Lock-in** - mitigate with containers, Terraform and OpenTelemetry.

### Quick example
```csharp
// Same code shape, different SDK and credential model
// Azure
var blob = new BlobServiceClient(new Uri(url), new DefaultAzureCredential());
// AWS (credentials come from the IAM role attached to the compute)
var s3 = new Amazon.S3.AmazonS3Client(Amazon.RegionEndpoint.APSouth1);
```

> [!TIP]
> Give a neutral answer with criteria (existing licences, team skills, services needed) instead of declaring one cloud better.
<!-- visual:end -->

## AWS vs Azure for .NET Core: Complete Guide with Challenges and Solutions

## Introduction: The Cloud Choice for .NET Developers

When it comes to deploying and scaling .NET applications in the cloud, the two leading choices are Microsoft Azure and Amazon Web Services (AWS). Both platforms offer mature ecosystems, global reach, and extensive services for hosting, managing, and securing .NET workloads. The choice impacts development experience, performance, cost efficiency, and ecosystem fit.

- **Azure** is Microsoft's cloud platform with deep integration into the .NET ecosystem.
- **AWS** is the market leader offering the broadest service portfolio and global infrastructure.

---

## Part 1: Platform Differences Overview

### 1.1 Core Philosophy Differences

| Aspect | Azure (.NET Focus) | AWS (.NET Focus) |
| --- | --- | --- |
| **Native Integration** | First-class .NET support, built by Microsoft | Full support but as one of many platforms |
| **Developer Experience** | Seamless Visual Studio integration | Works well with VS Code, Rider, CI/CD tools |
| **IDE Integration** | Publish directly from Visual Studio | Requires AWS Toolkit extension |
| **Identity Management** | Entra ID (Azure AD), Managed Identities | AWS Cognito, IAM Roles |
| **Service Philosophy** | Managed, opinionated services | Granular, flexible primitives |
| **Learning Curve** | Gentler for .NET teams | Steeper but more flexible |

### 1.2 Service Mapping Comparison

| Category | Azure (.NET Focus) | AWS (.NET Focus) |
| --- | --- | --- |
| **App Hosting (PaaS)** | Azure App Service | AWS Elastic Beanstalk, App Runner |
| **Containers** | Azure Container Apps, AKS | Amazon ECS, EKS |
| **Serverless** | Azure Functions | AWS Lambda |
| **Relational DB** | Azure SQL, PostgreSQL | Amazon RDS (SQL Server, PostgreSQL, Aurora) |
| **NoSQL DB** | Azure Cosmos DB | Amazon DynamoDB |
| **Object Storage** | Azure Blob Storage | Amazon S3 |
| **Secrets** | Azure Key Vault | AWS Secrets Manager + KMS |
| **CDN/Edge** | Azure Front Door | Amazon CloudFront |
| **Observability** | Azure Monitor, Application Insights | CloudWatch, AWS X-Ray |
| **Messaging** | Azure Service Bus | Amazon SQS, SNS |
| **Identity** | Entra ID | Amazon Cognito |

---

## Part 2: AWS Services for .NET Core Applications

### 2.1 Compute Services

#### AWS Elastic Beanstalk (PaaS Equivalent)
Elastic Beanstalk is AWS's Platform-as-a-Service offering for .NET applications, similar to Azure App Service.
- Automatic scaling
- Load balancing
- Health monitoring
- Platform updates
- Deployment versioning

#### AWS Lambda (Serverless)
AWS Lambda supports .NET 8 and .NET 6 as managed runtimes. With ARM64 using Graviton2, there have been vast improvements in .NET performance.
- .NET 8 (Native AOT support)
- .NET 6 (Managed runtime)

#### Amazon ECS / EKS (Containers)
Both ECS and EKS support Windows containers for legacy .NET Framework applications.

### 2.2 Data Services

- **Amazon RDS (Relational Database)**: Managed relational databases supporting SQL Server, PostgreSQL, MySQL, and Amazon Aurora.
- **Amazon DynamoDB (NoSQL)**: AWS's fully managed NoSQL database service, comparable to Cosmos DB.
- **Amazon S3 (Object Storage)**: AWS's object storage service for files, images, and backups.

### 2.3 Developer Tools

#### AWS SDK for .NET
The AWS SDK for .NET supports multiple platforms:

| Platform | Async Support | Synchronous Support | Notes |
| --- | --- | --- | --- |
| **.NET Core** | Yes | No | AWS service clients only support asynchronous calling patterns |
| **.NET Standard 2.0** | Yes | No | Complies with .NET Standard 2.0 |
| **.NET Framework 4.5+** | Yes | Yes | Supports async/await patterns |
| **.NET Framework 3.5** | Begin/End | Yes | Older Begin/End pattern (deprecated Aug 2024) |

*Key Note: Starting August 15, 2024, the AWS SDK for .NET ended support for .NET Framework 3.5 and changed the minimum .NET Framework version to 4.7.2.*

---

## Part 3: Common Challenges in AWS for .NET

### Challenge 1: Identity and Authentication
**Problem**: AWS lacks built-in integration with Microsoft Entra ID, making enterprise authentication more complex.

**Solution Architecture**:
```csharp
using Amazon.Extensions.NETCore.Setup;
using Amazon.Runtime;
using Amazon.S3;

// Option 1: Use IAM Roles (Recommended for EC2/ECS)
var options = new AWSOptions
{
    Region = Amazon.RegionEndpoint.USEast1
};
services.AddDefaultAWSOptions(options);
services.AddAWSService<IAmazonS3>();

// Option 2: Use AWS Secrets Manager for credentials
using Amazon.SecretsManager;
using Amazon.SecretsManager.Model;

public class SecretManagerService
{
    private readonly IAmazonSecretsManager _secretsManager;

    public async Task<string> GetSecretAsync(string secretName)
    {
        var request = new GetSecretValueRequest { SecretId = secretName };
        var response = await _secretsManager.GetSecretValueAsync(request);
        return response.SecretString;
    }
}
```

### Challenge 2: Development Experience and Debugging
**Problem**: AWS lacks the seamless Visual Studio integration that Azure provides, making debugging more challenging.

**Solution Architecture**:

`docker-compose.yml` for local development:
```yaml
version: '3.8'
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "8080:8080"
    environment:
      - ASPNETCORE_ENVIRONMENT=Development
      - AWS_REGION=us-east-1
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
    volumes:
      - ./src:/app/src
      - ~/.aws:/root/.aws  # Mount local AWS credentials
```

Visual Studio Code Configuration (`.vscode/launch.json`):
```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Launch AWS Lambda",
            "type": "coreclr",
            "request": "launch",
            "preLaunchTask": "build",
            "program": "${workspaceFolder}/src/MyFunction/bin/Debug/net8.0/MyFunction.dll",
            "cwd": "${workspaceFolder}/src/MyFunction",
            "env": {
                "AWS_LAMBDA_RUNTIME_API": "mock",
                "AWS_REGION": "us-east-1"
            }
        }
    ]
}
```

### Challenge 3: .NET SDK Versioning and Compatibility
**Problem**: The AWS SDK for .NET has different behavior across platforms, causing compatibility issues. Only async calling patterns are supported in .NET Core.

**Solution Architecture**:
```csharp
// Program.cs - Ensure async patterns for .NET Core
var builder = WebApplication.CreateBuilder(args);

// Configure AWS SDK for .NET Core
builder.Services.AddDefaultAWSOptions(builder.Configuration.GetAWSOptions());
builder.Services.AddAWSService<IAmazonS3>();

// Use async operations only in .NET Core
public class S3Service
{
    private readonly IAmazonS3 _s3Client;

    public async Task UploadFileAsync(string bucketName, string key, Stream stream)
    {
        var request = new PutObjectRequest
        {
            BucketName = bucketName,
            Key = key,
            InputStream = stream
        };
        await _s3Client.PutObjectAsync(request);
    }
}
```

### Challenge 4: Migration from Legacy .NET Framework
**Problem**: Migrating legacy .NET Framework applications to AWS containers can be complex and time-consuming.

**Solution Architecture**:

*Option 1: Use AWS App2Container (Recommended)*
```bash
# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
sudo yum install -y app2container

# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
app2container discover --type dotnet --server-id myserver

# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
app2container containerize --application-id myapp

# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
app2container deploy --application-id myapp --target ecs
```

*Option 2: Manual Migration Process (.csproj)*
```xml
<PropertyGroup>
  <TargetFramework>net8.0</TargetFramework>  <!-- Upgrade from net48 -->
  <OutputType>Exe</OutputType>
  <EnableWindowsTargeting>true</EnableWindowsTargeting>
</PropertyGroup>

<ItemGroup>
  <PackageReference Include="Microsoft.Windows.Compatibility" Version="8.0.0" />
  <PackageReference Include="AWSSDK.Extensions.NETCore.Setup" Version="3.7.300" />
</ItemGroup>
```

### Challenge 5: Serverless Cold Starts with .NET
**Problem**: .NET Lambda functions experience higher cold start latency compared to other runtimes due to JIT compilation and dependency loading.

**Solution Architecture**:
```xml
<!-- Option 1: Use Native AOT compilation (.NET 8) -->
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <PublishAot>true</PublishAot>
    <InvariantGlobalization>true</InvariantGlobalization>
  </PropertyGroup>
</Project>
```

**Performance Comparison Results**:
| Runtime | Cold Start (ms) | Warm Start (ms) | Memory Usage |
| --- | --- | --- | --- |
| .NET 8 Native AOT | 150-250 | 10-20 | Low |
| .NET 8 Managed | 400-600 | 15-25 | Medium |
| .NET 6 | 500-700 | 20-30 | Medium |
| Node.js 20 | 100-200 | 5-10 | Low |
| Python 3.11 | 150-250 | 5-10 | Low |

### Challenge 6: Monitoring and Observability
**Problem**: AWS monitoring tools for .NET apps require more configuration compared to Azure's integrated Application Insights.

**Solution Architecture**:
```csharp
// Program.cs - Configure OpenTelemetry with AWS X-Ray
using OpenTelemetry;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

var builder = WebApplication.CreateBuilder(args);

// Configure OpenTelemetry
builder.Services.AddOpenTelemetry()
    .WithTracing(tracing => tracing
        .SetResourceBuilder(ResourceBuilder.CreateDefault().AddService("MyApp"))
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddSqlClientInstrumentation()
        .AddAWSInstrumentation()
        .AddOtlpExporter());

// Configure CloudWatch logging
builder.Logging.ClearProviders();
builder.Logging.AddAWSLogging(new AWSLoggingConfig
{
    LogGroup = "MyApp",
    Region = "us-east-1",
    LogLevel = LogLevel.Information
});
```

### Challenge 7: Cost Optimization and Management
**Problem**: AWS pricing can be complex and costs can spiral quickly without proper management.

**Solution Architecture**:
```yaml
# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
Globals:
  Function:
    Architectures:
      - arm64
    MemorySize: 1024
    Runtime: dotnet8
```

```csharp
// Configure S3 lifecycle policies in CDK code
var lifecycleRule = new LifecycleRule
{
    Id = "CostOptimization",
    Status = LifecycleRuleStatus.Enabled,
    Transitions = new[]
    {
        new Transition
        {
            StorageClass = StorageClass.StandardIa,
            TransitionAfter = Duration.Days(30)
        },
        new Transition
        {
            StorageClass = StorageClass.Glacier,
            TransitionAfter = Duration.Days(90)
        }
    },
    Expiration = new Expiration { Days = 365 }
};
```

---

## Part 4: Migration from Azure to AWS

### 4.1 Migration Checklist

| Phase | Task | Azure Service | AWS Service | Challenge |
| --- | --- | --- | --- | --- |
| **1. Assessment** | Inventory workloads | Azure Portal | AWS Migration Hub | Service mapping |
| **2. Identity** | User authentication | Entra ID | Amazon Cognito | Different paradigms |
| **3. Compute** | App hosting | App Service | Elastic Beanstalk | Configuration differences |
| **4. Database** | Data migration | Azure SQL | RDS SQL Server | Migration tools |
| **5. Storage** | File/object storage | Blob Storage | S3 | SDK changes |
| **6. Messaging** | Queue/event processing | Service Bus | SQS/SNS | Feature parity |
| **7. Monitoring** | Telemetry | Application Insights | CloudWatch+X-Ray | Instrumentation changes |
| **8. CI/CD** | Deployment | Azure DevOps/GitHub | AWS CodePipeline | Pipeline rewrite |

### 4.2 Data Migration Strategies
```csharp
// Database migration with AWS DMS
public class DatabaseMigrationService
{
    private readonly IAmazonDatabaseMigrationService _dms;

    public async Task StartMigrationAsync(string sourceEndpointArn, string targetEndpointArn)
    {
        var request = new CreateReplicationTaskRequest
        {
            ReplicationTaskIdentifier = "AzureSQL-to-AWSRDS",
            SourceEndpointArn = sourceEndpointArn,
            TargetEndpointArn = targetEndpointArn,
            MigrationType = MigrationTypeValue.FullLoadAndCdc,
            TableMappings = GenerateTableMappings()
        };

        await _dms.CreateReplicationTaskAsync(request);
    }
}
```

### 4.3 Code Migration Patterns
```csharp
// BEFORE: Azure
using Azure.Storage.Blobs;

public class AzureService
{
    private readonly BlobServiceClient _blobClient;

    public async Task UploadFileAsync(Stream stream, string fileName)
    {
        var container = _blobClient.GetBlobContainerClient("uploads");
        var blob = container.GetBlobClient(fileName);
        await blob.UploadAsync(stream);
    }
}

// AFTER: AWS
using Amazon.S3;
using Amazon.S3.Transfer;

public class AWSService
{
    private readonly IAmazonS3 _s3Client;
    private readonly TransferUtility _transferUtility;

    public async Task UploadFileAsync(Stream stream, string fileName)
    {
        var uploadRequest = new TransferUtilityUploadRequest
        {
            InputStream = stream,
            BucketName = "uploads",
            Key = fileName
        };
        await _transferUtility.UploadAsync(uploadRequest);
    }
}
```

---

## Part 5: Best Practices for .NET on AWS

### 5.1 Development Best Practices

| Practice | Description | Implementation |
| --- | --- | --- |
| **Use AWSSDK.Extensions** | Proper DI integration | `services.AddAWSService<IAmazonS3>()` |
| **Use IAM Roles** | Avoid hard-coded credentials | EC2/ECS instance profiles |
| **Use Secrets Manager** | Secure configuration | `SecretsManager` client |
| **Implement Structured Logging** | CloudWatch integration | Serilog + CloudWatch sink |
| **Use Distributed Tracing** | AWS X-Ray instrumentation | `AddXRayTracing()` |
| **Use Native AOT** | Improve cold starts | `PublishAot=true` |
| **Use Graviton** | Cost/performance optimization | ARM64 architecture |

### 5.2 Deployment Best Practices
```yaml
# AWS vs Azure for .NET Core — Platform Differences, Challenges & Migration (Deepseek)
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31

Globals:
  Function:
    Runtime: dotnet8
    Architectures:
      - arm64  # Use Graviton for cost savings
    MemorySize: 1024
    Timeout: 30
    Tracing: Active  # Enable X-Ray

Resources:
  MyApiFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: ./src/MyApi/
      Handler: MyApi::MyApi.LambdaEntryPoint::FunctionHandlerAsync
      Events:
        ApiRoot:
          Type: HttpApi
          Properties:
            Path: /{proxy+}
            Method: ANY
```

### 5.3 Security Best Practices

| Practice | Description | Implementation |
| --- | --- | --- |
| **IAM Least Privilege** | Minimal permissions | Fine-grained policies |
| **Secrets Manager** | Secure secrets | `SecretsManager` with rotation |
| **Encryption** | Data at rest/transit | KMS, S3 SSE, RDS encryption |
| **VPC Security** | Private subnets | VPC with private endpoints |
| **WAF** | API protection | AWS WAF with managed rules |
| **CloudTrail** | Audit logging | Enable CloudTrail |

---

## Summary: Decision Framework

### Choose Azure if:
- You're already invested in Microsoft technologies (Windows Server, SQL Server, Office 365, Visual Studio).
- You want the smoothest integration with .NET, EF Core, and Entra ID.
- You prefer a more managed experience with less configuration.
- You need seamless Visual Studio debugging.

### Choose AWS if:
- You need global coverage with the largest infrastructure footprint.
- You want flexible cost options like spot instances.
- You plan to use hybrid environments mixing Windows, Linux, and containers.
- You need access to AWS's vast breadth of services beyond core hosting.
- You want access to Graviton compute for price/performance.

---

## Appendix: Service Mapping Quick Reference

| Azure Service | AWS Service | Purpose |
| --- | --- | --- |
| App Service | Elastic Beanstalk | PaaS Web Apps |
| Azure Functions | AWS Lambda | Serverless Functions |
| AKS | EKS | Kubernetes |
| Container Apps | ECS | Container Orchestration |
| Azure SQL | RDS SQL Server | Managed SQL |
| Cosmos DB | DynamoDB | NoSQL Database |
| Blob Storage | S3 | Object Storage |
| Service Bus | SQS | Message Queue |
| Event Hubs | Kinesis | Event Streaming |
| Key Vault | Secrets Manager | Secret Management |
| Entra ID | Cognito + IAM | Identity Management |
| Application Insights | CloudWatch + X-Ray | Observability |

<!-- examples:start -->
## More examples & practice

The note maps Azure services to AWS services in tables and shows migration snippets. These examples show what the mapping looks like in working code: a storage interface that hides the cloud, a message consumer on each side, config and secret sources, a Lambda-hosted minimal API, and storage lifecycle rules.

### Example 1 — Keep the cloud behind one interface (the lock-in answer)
The note says to reduce lock-in. The simplest tool is a small interface of your own, with one implementation per cloud, chosen by configuration.
```csharp
public interface IFileStore
{
    Task SaveAsync(string name, Stream content, CancellationToken ct = default);
}

// Azure implementation (Azure.Storage.Blobs + Azure.Identity)
public class BlobFileStore(BlobServiceClient client) : IFileStore
{
    public async Task SaveAsync(string name, Stream content, CancellationToken ct = default)
    {
        var container = client.GetBlobContainerClient("uploads");
        await container.GetBlobClient(name).UploadAsync(content, overwrite: true, ct);
    }
}

// AWS implementation (AWSSDK.S3)
public class S3FileStore(IAmazonS3 s3) : IFileStore
{
    public async Task SaveAsync(string name, Stream content, CancellationToken ct = default)
    {
        await s3.PutObjectAsync(new PutObjectRequest
        {
            BucketName = "uploads",
            Key = name,
            InputStream = content
        }, ct);
    }
}

// Program.cs - pick the cloud with one setting: "Cloud": "Azure" or "Aws"
if (builder.Configuration["Cloud"] == "Aws")
{
    builder.Services.AddAWSService<IAmazonS3>();
    builder.Services.AddSingleton<IFileStore, S3FileStore>();
}
else
{
    builder.Services.AddSingleton(new BlobServiceClient(
        new Uri(builder.Configuration["Storage:Url"]!), new DefaultAzureCredential()));
    builder.Services.AddSingleton<IFileStore, BlobFileStore>();
}

app.MapPost("/upload/{name}", async (string name, HttpRequest req, IFileStore store) =>
{
    await store.SaveAsync(name, req.Body);
    return Results.Created($"/files/{name}", null);
});
```
The controllers and handlers only know `IFileStore`. Moving clouds means writing one new class, not touching business code.

**Why it matters:** this gives an honest answer to the lock-in question. You pay a small abstraction cost only at the edges where the clouds really differ (storage, messaging, secrets).

### Example 2 — The same worker on Service Bus and on SQS
Service Bus pushes messages to a processor. SQS has no push model in the SDK; you poll, process, then delete. Seeing both side by side shows the real difference in delivery handling.
```csharp
// Azure: processor pushes messages, you complete or abandon
var processor = client.CreateProcessor("orders", new ServiceBusProcessorOptions
{
    AutoCompleteMessages = false,
    MaxConcurrentCalls = 4
});
processor.ProcessMessageAsync += async args =>
{
    await HandleAsync(args.Message.Body.ToString());
    await args.CompleteMessageAsync(args.Message);      // otherwise it is redelivered
};
processor.ProcessErrorAsync += args => { logger.LogError(args.Exception, "SB error"); return Task.CompletedTask; };
await processor.StartProcessingAsync();
```
```csharp
// AWS: long-poll the queue, delete after success (AWSSDK.SQS)
public class OrdersWorker(IAmazonSQS sqs, ILogger<OrdersWorker> logger) : BackgroundService
{
    private const string QueueUrl = "https://sqs.us-east-1.amazonaws.com/123456789012/orders";

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            var response = await sqs.ReceiveMessageAsync(new ReceiveMessageRequest
            {
                QueueUrl = QueueUrl,
                MaxNumberOfMessages = 10,
                WaitTimeSeconds = 20          // long polling, fewer empty calls
            }, ct);

            foreach (var m in response.Messages)
            {
                try
                {
                    await HandleAsync(m.Body);
                    await sqs.DeleteMessageAsync(QueueUrl, m.ReceiptHandle, ct);
                }
                catch (Exception ex)
                {
                    // no delete: the message reappears after the visibility timeout
                    logger.LogError(ex, "Failed {MessageId}", m.MessageId);
                }
            }
        }
    }
}
```
| Concept | Service Bus | SQS |
| --- | --- | --- |
| Receive | Push to processor | You poll (long polling) |
| Acknowledge | `CompleteMessageAsync` | `DeleteMessageAsync` |
| Failed message returns after | Lock expires | Visibility timeout ends |
| Dead letters | Built-in DLQ after `MaxDeliveryCount` | Dead-letter queue via redrive policy (`maxReceiveCount`) |

**Why it matters:** both are at-least-once, so the handler must be idempotent on either cloud. The note's "feature parity" challenge is mostly about ordering (sessions vs FIFO queues) and topics (Service Bus topics vs SNS + SQS).

### Example 3 — Config and secrets: Azure vs AWS providers
Secrets are one of the places where code really changes during migration. Both clouds can feed `IConfiguration`, so the rest of the app keeps reading `Configuration["..."]`.
```csharp
// Azure: Key Vault as a configuration source (Azure.Extensions.AspNetCore.Configuration.Secrets)
builder.Configuration.AddAzureKeyVault(
    new Uri("https://my-vault.vault.azure.net/"),
    new DefaultAzureCredential());

// AWS: Parameter Store as a configuration source (Amazon.Extensions.Configuration.SystemsManager)
builder.Configuration.AddSystemsManager("/myapp/prod");
```
```text
Key Vault secret name:      ConnectionStrings--Default
Parameter Store parameter:  /myapp/prod/ConnectionStrings/Default
Both surface as:            Configuration["ConnectionStrings:Default"]
```
Key Vault does not allow `:` in names, so it uses `--`, which the provider turns into `:`. Parameter Store uses `/` after the prefix.

**Why it matters:** in both cases the compute identity (Managed Identity or IAM role) is the credential. No password lives in the app.

### Example 4 — An ASP.NET Core minimal API on AWS Lambda
The note discusses Lambda cold starts. The code change to run a normal minimal API on Lambda is only one line.
```csharp
// dotnet add package Amazon.Lambda.AspNetCoreServer.Hosting
var builder = WebApplication.CreateBuilder(args);

// Runs on Kestrel locally, and as a Lambda handler when hosted by API Gateway HTTP API
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();
app.MapGet("/hello/{name}", (string name) => Results.Ok(new { message = $"Hello {name}" }));
app.Run();
```
```yaml
# template.yaml (AWS SAM)
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31
Resources:
  Api:
    Type: AWS::Serverless::Function
    Properties:
      Runtime: dotnet8
      Architectures: [ arm64 ]
      MemorySize: 1024
      Timeout: 15
      Handler: MyApi            # for minimal APIs the handler is the assembly name
      CodeUri: ./src/MyApi/
      Events:
        Http:
          Type: HttpApi
```
```text
GET /hello/Asha  ->  200  {"message":"Hello Asha"}
```
Cold start is the first-call penalty. ReadyToRun compilation (`<PublishReadyToRun>true</PublishReadyToRun>`) and a larger memory size (more CPU) both shorten it; Native AOT shortens it more but limits reflection.

**Why it matters:** the same `Program.cs` runs locally and on Lambda, so you can compare cost and latency with Azure Functions or Container Apps using one codebase.

### Example 5 — Storage lifecycle rules on both clouds
The note shows a CDK `LifecycleRule`. Most teams set the same cost policy with the CLI and a JSON file. Both rules below do the same thing: move to a cheaper tier at 30 days, to archive at 90, delete at 365.
```json
{
  "Rules": [
    {
      "ID": "CostOptimization",
      "Status": "Enabled",
      "Filter": { "Prefix": "logs/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER" }
      ],
      "Expiration": { "Days": 365 }
    }
  ]
}
```
```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket my-bucket --lifecycle-configuration file://lifecycle.json
```
```json
{
  "rules": [
    {
      "enabled": true,
      "name": "cost-optimization",
      "type": "Lifecycle",
      "definition": {
        "filters": { "blobTypes": [ "blockBlob" ], "prefixMatch": [ "logs/" ] },
        "actions": {
          "baseBlob": {
            "tierToCool": { "daysAfterModificationGreaterThan": 30 },
            "tierToArchive": { "daysAfterModificationGreaterThan": 90 },
            "delete": { "daysAfterModificationGreaterThan": 365 }
          }
        }
      }
    }
  ]
}
```
```bash
az storage account management-policy create \
  --account-name mystorageacct --resource-group rg-demo --policy @policy.json
```
**Why it matters:** the concepts match one to one (Standard-IA is Cool, Glacier is Archive), but the file formats and names differ, which is what you hit during migration.

### Practice
1. Add a new `GcsFileStore` to Example 1. What must change in the controllers?
   **Answer:** nothing. Write the class that implements `IFileStore` and register it in `Program.cs`.
2. In the SQS worker, a message handler throws. When does the message come back, and what stops it looping forever?
   **Answer:** it returns when its visibility timeout expires. A redrive policy with `maxReceiveCount` (for example 5) moves it to a dead-letter queue after that many receives.
3. Which setting turns a minimal API into a Lambda-compatible app, and what is the SAM `Handler` value?
   **Answer:** `builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi)`; the handler is the project's assembly name.
<!-- examples:end -->
