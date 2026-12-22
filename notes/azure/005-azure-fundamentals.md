<!-- part: Azure Fundamentals & Service Overviews -->
# Azure Fundamentals — Services by Category, Pricing, Regions & Best Practices
> From your notes · Azure · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A catalogue of Azure services grouped by category (AI, compute, storage, databases, networking, security, DevOps and more), with intro concepts like service models, subscriptions, resource groups and regions. Learn the categories first, then pick the right service inside each.

```mermaid
flowchart LR
    AZ["Azure"] --> AI["AI + ML"]
    AZ --> CMP["Compute"]
    AZ --> STO["Storage"]
    AZ --> DB["Databases"]
    AZ --> NET["Networking"]
    AZ --> SEC["Identity + Security"]
    AZ --> INT["Integration"]
    AZ --> DEV["DevOps"]
    AZ --> ANA["Analytics"]
```

### Key points
- **IaaS** - virtualized hardware such as VMs.
- **PaaS** - managed platform such as App Service.
- **SaaS** - complete product such as Microsoft 365.
- **Subscription** - billing unit; **Resource Group** - logical container; **Region** - geography.
- **Interfaces** - Portal, CLI, PowerShell and REST APIs all reach the same platform.
- **Azure Arc** - extends Azure management to on-premises and other clouds.
- **AI Services** - prebuilt vision, speech and language APIs; **Azure OpenAI** for generative models.
- **Synapse and Databricks** - analytics and big data.

### Quick example
```bash
# Azure Fundamentals — Services by Category, Pricing, Regions & Best Practices
az account list-locations --query "[?metadata.regionType=='Physical'].name" -o tsv | head -5
az provider list --query "[?registrationState=='Registered'].namespace" -o tsv | head -5
# Azure Fundamentals — Services by Category, Pricing, Regions & Best Practices
# Azure Fundamentals — Services by Category, Pricing, Regions & Best Practices
```

> [!TIP]
> Be ready to place a service in its category and model (for example Azure Functions is serverless PaaS compute) instead of just listing names.
<!-- visual:end -->

## Comprehensive Guide to Microsoft Azure: Services, Categories, and Key Topics

Hello Sivaraman! As you're preparing a document on Microsoft Azure (often simply called Azure), this guide provides a structured, detailed overview based on the latest available information as of January 2026. Azure is Microsoft's cloud computing platform, offering over 200 services across Infrastructure as a Service (IaaS), Platform as a Service (PaaS), and Software as a Service (SaaS) models. It enables businesses to build, deploy, and manage applications globally with scalability, security, and hybrid capabilities.

This document is organized into sections: an introduction, service categories with detailed service lists and descriptions, and additional key topics like pricing, security, and best practices. I've drawn from official Microsoft sources and reliable overviews to ensure accuracy. Note: Azure evolves rapidly, so check the official Azure portal (portal.azure.com) for the most current details.

## Section 1: Introduction to Microsoft Azure

### What is Microsoft Azure?
Microsoft Azure is a cloud computing platform launched in 2010 (originally as Windows Azure) that provides on-demand computing, storage, networking, and more. It supports hybrid environments, allowing seamless integration between on-premises data centers and the cloud via tools like Azure Arc. Azure operates in over 60 regions worldwide, ensuring low-latency access and compliance with local regulations.

### Key Benefits
- **Scalability**: Auto-scale resources based on demand.
- **Cost-Effectiveness**: Pay-as-you-go pricing.
- **Global Reach**: Data centers in 140+ countries.
- **Integration**: Works well with Microsoft tools (e.g., Windows Server, SQL Server) and open-source technologies.
- **Innovation**: Strong focus on AI, IoT, and analytics.

### Service Models
- **IaaS**: Provides virtualized hardware (e.g., VMs, storage).
- **PaaS**: Manages the underlying infrastructure (e.g., App Service for web apps).
- **SaaS**: Fully managed applications (e.g., Microsoft 365 integration).

### How Azure Works
Azure resources are organized into **Subscriptions** (billing units), **Resource Groups** (logical containers), and **Regions** (geographic locations). You interact via the Azure Portal, CLI, PowerShell, or APIs.

## Section 2: Azure Services by Category

Azure services are categorized into foundational, mainstream, and strategic based on availability and deployment policies.

### 2.1: AI + Machine Learning
Services for building intelligent applications using pre-built models or custom training.

- **Azure AI Services**: Suite for vision, speech, language, and decision-making (e.g., Computer Vision for image analysis). Use case: Sentiment analysis in customer feedback.
- **Azure Machine Learning**: End-to-end ML platform for building, training, and deploying models. Supports AutoML and MLOps.
- **Azure AI Bot Service**: Create conversational AI bots integrated with channels like Teams or web.
- **Azure OpenAI Service**: Access to models like GPT for generative AI.
- **Azure AI Search**: AI-powered search for documents and data.
- **Anomaly Detector**: Detects unusual patterns in time-series data.

### 2.2: Analytics
Tools for data processing, visualization, and insights.

- **Azure Synapse Analytics**: Unified analytics service for big data and data warehousing.
- **Azure Databricks**: Apache Spark-based platform for big data analytics and AI.
- **Azure Data Factory**: ETL service for data integration and orchestration.
- **Azure Stream Analytics**: Real-time data processing from IoT or logs.
- **Power BI Embedded**: Embed interactive data visualizations in apps.
- **Azure Analysis Services**: OLAP and tabular modeling for BI.
- **Azure Purview**: Data governance and cataloging.

### 2.3: Compute
Core services for running applications and workloads.

- **Azure Virtual Machines (VMs)**: Scalable VMs supporting Windows/Linux. Series like Ev5 for general-purpose, M-series for memory-intensive.<Use case: Hosting legacy apps.
- **Azure App Service**: PaaS for web apps, APIs, and mobile backends.
- **Azure Functions**: Serverless compute for event-driven code.
- **Azure Batch**: Cloud-scale job scheduling for HPC workloads.
- **Azure Kubernetes Service (AKS)**: Managed Kubernetes for container orchestration.
- **Azure Container Instances**: Run containers without managing servers.

### 2.4: Databases
Managed databases for structured and unstructured data.

- **Azure SQL Database**: Fully managed relational database (PaaS version of SQL Server).
- **Azure Cosmos DB**: Globally distributed NoSQL database with multi-model support.
- **Azure Database for PostgreSQL/MySQL/MariaDB**: Managed open-source RDBMS.
- **Azure Cache for Redis**: In-memory data store for caching.
- **Azure SQL Managed Instance**: Near-100% compatibility with on-premises SQL Server.

### 2.5: Storage
Scalable, secure storage solutions.

- **Azure Blob Storage**: Object storage for unstructured data like images/videos.
- **Azure Files**: Managed file shares for cloud or on-premises.
- **Azure Disk Storage**: Persistent disks for VMs.
- **Azure Data Lake Storage**: Big data storage optimized for analytics.
- **Azure Archive Storage**: Low-cost storage for rarely accessed data.
- **Azure Elastic SAN**: Block storage for mission-critical apps.

### 2.6: Networking
Services for connectivity and traffic management.

- **Azure Virtual Network (VNet)**: Private networks in the cloud.
- **Azure Load Balancer**: Distributes traffic across VMs.
- **Azure Application Gateway**: Web traffic load balancer with WAF.
- **Azure VPN Gateway**: Secure site-to-site connectivity.
- **Azure ExpressRoute**: Private connection to Azure data centers.
- **Azure DNS**: Hosting for DNS domains.
- **Azure Front Door**: Global CDN and WAF for web apps.

### 2.7: Identity and Security
Tools for access control and protection.

- **Azure Active Directory (Azure AD)**: Cloud-based IAM for users, apps, and devices. Now part of Microsoft Entra ID.
- **Azure Key Vault**: Secure storage for secrets, keys, and certificates.
- **Microsoft Defender for Cloud**: Unified security management.
- **Azure Sentinel**: Cloud-native SIEM and SOAR.
- **Azure Bastion**: Secure RDP/SSH access to VMs.

### 2.8: Internet of Things (IoT)
Services for connected devices.

- **Azure IoT Hub**: Managed service for bi-directional device communication.
- **Azure IoT Central**: SaaS for building IoT apps without coding.
- **Azure Sphere**: Secure IoT platform for MCU devices.
- **Azure Digital Twins**: Model physical environments digitally.
- **Azure Maps**: Geospatial services for location intelligence.

### 2.9: Integration
Connect apps and data.

- **Azure Logic Apps**: Serverless workflows for automation.
- **Azure API Management**: Publish, secure, and analyze APIs.
- **Azure Service Bus**: Reliable messaging.
- **Azure Event Grid**: Event routing service.
- **Azure API Center**: Centralized API inventory.

### 2.10: Developer Tools and DevOps
For building and deploying apps.

- **Azure DevOps**: CI/CD, repos, boards, and pipelines.
- **Visual Studio App Center**: Build, test, and distribute mobile apps.
- **Azure App Configuration**: Centralized config management.
- **Azure DevTest Labs**: Provision dev/test environments.
- **Azure SignalR Service**: Real-time web functionality.

### 2.11: Management and Governance
For monitoring and optimization.

- **Azure Monitor**: Full-stack monitoring for apps and infrastructure.
- **Azure Automation**: Process automation and configuration management.
- **Azure Advisor**: Personalized recommendations for optimization.
- **Azure Policy**: Enforce organizational standards.
- **Azure Backup**: Cloud backup for data protection.

### 2.12: Media and Communications
For content delivery and comms.

- **Azure Content Delivery Network (CDN)**: Global content caching for low-latency delivery.
- **Azure Media Services**: Encoding, streaming, and analytics for video.
- **Azure Communication Services**: Add voice, video, chat to apps.

### 2.13: Migration and Hybrid/Multicloud
For moving to Azure.

- **Azure Migrate**: Assess and migrate on-premises workloads.
- **Azure Arc**: Manage hybrid resources as if in Azure.
- **Azure Database Migration Service**: Migrate databases with minimal downtime.
- **Azure Site Recovery**: Disaster recovery as a service.

## Section 3: Additional Key Topics

### 3.1: Pricing and Cost Management
Azure uses a pay-as-you-go model. Free tier includes services like Azure AI Search (50 MB storage) and Azure AD B2C (50,000 MAUs). Tools: Azure Pricing Calculator, Cost Management + Billing. Reservations and Spot VMs save costs.

### 3.2: Regions and Availability
Services deploy to regions (e.g., East US, West Europe). Categories: Foundational (e.g., VMs, Cosmos DB) available in most regions; Mainstream (e.g., AI Search) in many; Strategic (e.g., Azure Analysis Services) in select.

### 3.3: Security and Compliance
Features: Zero Trust model, encryption at rest/transit, compliance with GDPR, HIPAA (over 100 certifications). Tools: Azure Security Center, Microsoft Purview for data protection.

### 3.4: Getting Started
1. Create a free account at azure.microsoft.com (includes $200 credit).
2. Use Azure Portal to provision resources.
3. Learn via Microsoft Learn (free modules).
4. Integrate with GitHub Actions for CI/CD (as in your previous queries).

### 3.5: Best Practices and Use Cases
- **Hybrid Cloud**: Use Azure Stack for on-premises Azure.
- **AI-Driven Apps**: Combine OpenAI with App Service.
- **Big Data**: Synapse + Data Lake for analytics.
- Monitor with eG Innovations or native tools for performance.

This covers the essentials for your document. If you need deeper dives (e.g., on a specific service like Azure DevOps) or expansions (e.g., code examples), let me know!

<!-- examples:start -->
## More examples & practice

The note is a catalogue of services with no commands. These examples show how the basic ideas (subscription, resource group, region, IaaS/PaaS/serverless) look in practice, and how to call two of the AI services from C#.

### Example 1 — The hierarchy in practice: subscription, resource group, region and tags
You want to see which subscription you are working in, create a resource group with tags, and list what is inside it.
```bash
az account show --query "{name:name, id:id, tenant:tenantId}" -o table

az group create --name rg-learning --location westeurope \
  --tags Environment=Dev Owner=TeamA

az resource list --resource-group rg-learning \
  --query "[].{Name:name, Type:type, Region:location}" -o table
```
```text
Name              Id                                    Tenant
----------------  ------------------------------------  ------------------------------------
Visual Studio...  00000000-0000-0000-0000-000000000000  11111111-1111-1111-1111-111111111111

(Resource group is empty at first, so the last command prints nothing.)
```
Deleting the group removes everything inside it in one step:
```bash
az group delete --name rg-learning --yes --no-wait
```
**Why it matters:** The resource group is the unit of lifecycle. Put things that live and die together in one group and cleanup is a single command.

### Example 2 — The same idea in three service models
A small .NET 8 web app can run as IaaS, PaaS or serverless. What changes is how much you manage.
```bash
# IaaS: a virtual machine. You patch the OS, install .NET, configure the web server.
az vm create -g rg-learning -n vm-web --image Ubuntu2204 --size Standard_B1s \
  --admin-username azureuser --generate-ssh-keys

# PaaS: App Service. You deploy code; Azure runs the OS, runtime and load balancing.
az appservice plan create -g rg-learning -n plan-web --sku B1 --is-linux
az webapp create -g rg-learning -p plan-web -n web-learning-4821 --runtime "DOTNETCORE:8.0"

# Serverless PaaS: Azure Functions on the Consumption plan. You pay per execution.
az storage account create -g rg-learning -n stfunclearning4821 --sku Standard_LRS
az functionapp create -g rg-learning -n func-learning-4821 \
  --consumption-plan-location westeurope --runtime dotnet-isolated \
  --functions-version 4 --storage-account stfunclearning4821
```
| Option | You manage | Azure manages | Typical use |
|---|---|---|---|
| Virtual Machine (IaaS) | OS, runtime, app, patches | Hardware, virtualization | Legacy apps, full OS control |
| App Service (PaaS) | App and settings | OS, runtime, scaling | Web apps and APIs |
| Functions (serverless PaaS) | Function code | Everything else, scales to zero | Event-driven tasks |

> [!TIP]
> If asked to place a service, answer with both the category and the model, for example: "Azure Functions: compute, serverless PaaS."

**Why it matters:** More control means more operational work. Start from the most managed option that still fits.

### Example 3 — Azure AI Services: sentiment analysis from C#
The note lists Azure AI Services (Language) with the use case "sentiment analysis in customer feedback". Here is that use case with the `Azure.AI.TextAnalytics` package.
```csharp
using Azure;
using Azure.AI.TextAnalytics;

var endpoint = new Uri(Environment.GetEnvironmentVariable("LANGUAGE_ENDPOINT")!);
var key = new AzureKeyCredential(Environment.GetEnvironmentVariable("LANGUAGE_KEY")!);
var client = new TextAnalyticsClient(endpoint, key);

string[] reviews =
{
    "The delivery was fast and the support team was helpful.",
    "The app keeps crashing and nobody answers my emails."
};

foreach (var text in reviews)
{
    DocumentSentiment result = client.AnalyzeSentiment(text);
    Console.WriteLine($"{result.Sentiment} " +
                      $"(positive {result.ConfidenceScores.Positive:P0}, " +
                      $"negative {result.ConfidenceScores.Negative:P0})");
}
```
```text
Positive (positive 99%, negative 0%)
Negative (positive 0%, negative 98%)
```
**Why it matters:** A prebuilt AI service needs no model training. You create the resource, copy the endpoint and key (store the key in Key Vault, not in code), and call it.

### Example 4 — Azure OpenAI: a chat call using Entra ID instead of a key
Azure OpenAI is listed for generative models. With the `Azure.AI.OpenAI` 2.x package you call a model deployment (the name you gave it in the portal, not the base model name).
```csharp
using Azure.AI.OpenAI;
using Azure.Identity;
using OpenAI.Chat;

var client = new AzureOpenAIClient(
    new Uri("https://my-openai.openai.azure.com/"),
    new DefaultAzureCredential());

ChatClient chat = client.GetChatClient("gpt-4o-mini");   // deployment name

ChatCompletion completion = chat.CompleteChat(
    new SystemChatMessage("You explain Azure terms in one sentence."),
    new UserChatMessage("What is a resource group?"));

Console.WriteLine(completion.Content[0].Text);
```
```text
A resource group is a logical container that holds related Azure resources so you can manage, secure and delete them together.
```
> [!IMPORTANT]
> The identity must have the `Cognitive Services OpenAI User` role on the resource. Without it the call returns 401 even though you are signed in.

**Why it matters:** Using `DefaultAzureCredential` means no API key to leak or rotate.

### Practice
1. Write the command that lists all regions your subscription can use, showing only their names.
   **Answer:** `az account list-locations --query "[].name" -o tsv`
2. You need a nightly job that runs 2 minutes and costs nothing when idle. Which category and model fit?
   **Answer:** Compute, serverless PaaS: Azure Functions with a Timer trigger on the Consumption plan.
3. What single command deletes a test environment made of a VM, a web app and a storage account that are all in `rg-learning`?
   **Answer:** `az group delete --name rg-learning --yes`
<!-- examples:end -->
