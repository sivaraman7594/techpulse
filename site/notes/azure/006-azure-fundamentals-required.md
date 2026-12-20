<!-- part: Complete guides -->
# Azure Fundamentals - Required
> From your notes · Azure · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A focused overview of eight Azure categories: AI, Analytics, Compute, Storage, Databases, Identity and Security, Integration, and Developer Tools and DevOps, with key services and features in each.

```mermaid
flowchart LR
    A["Selected categories"] --> AI["AI + ML"]
    A --> AN["Analytics"]
    A --> CO["Compute"]
    A --> ST["Storage"]
    A --> DB["Databases"]
    A --> ID["Identity + Security"]
    A --> IN["Integration"]
    A --> DV["DevOps tools"]
    AI --> AI1["Azure ML / OpenAI / AI Services"]
    AN --> AN1["Synapse / Databricks"]
```

### Key points
- **Azure Machine Learning** - full ML lifecycle: AutoML, model catalog, MLOps.
- **Azure AI Services** - prebuilt vision, speech, language and document APIs.
- **Azure OpenAI** - GPT-style models with enterprise security.
- **AI Search** - indexing plus semantic search over documents.
- **Synapse** - unified warehouse and big data; **Databricks** - managed Spark.
- **Compute** - VMs, App Service, Functions, containers.
- **Storage and databases** - Blob, Files, Queues; SQL, Cosmos DB, PostgreSQL.
- **Identity and Security** - Entra ID, Key Vault, Defender.
- **Integration** - Service Bus, Event Grid, Logic Apps, API Management.

### Quick example
```bash
# Create an Azure OpenAI resource (Cognitive Services account)
az cognitiveservices account create -g rg-ai -n my-openai --kind OpenAI --sku S0 -l swedencentral
az cognitiveservices account show -g rg-ai -n my-openai --query properties.endpoint -o tsv
# https://my-openai.openai.azure.com/
```

> [!TIP]
> Service names and branding change often (Cognitive Services became AI Services), so mention both old and new names in interviews.
<!-- visual:end -->

## Detailed Guide to Selected Azure Categories and Services

Hello Sivaraman! As you're preparing your document, here's a focused, comprehensive overview of the Azure categories you specified: Azure AI (including Machine Learning), Analytics, Compute, Storage, Databases, Identity and Security, Integration, and Developer Tools and DevOps. This is based on the most current information available as of January 2026, drawn from official Microsoft Azure documentation, product pages, and reliable sources.Each section includes a list of key services with brief descriptions, key features, and any notable updates or sub-services. For the latest pricing, availability, or hands-on details, refer to the Azure Portal or Microsoft Learn.

## Azure AI (AI + Machine Learning)

Azure AI encompasses services for building intelligent applications, including pre-built AI capabilities (via Azure AI Services) and custom machine learning (via Azure Machine Learning). It supports end-to-end AI development, from data processing to deployment, with a focus on responsible AI, scalability, and integration with tools like OpenAI models.

- **Microsoft Foundry**: Build, deploy, and scale AI apps and agents with business context for impact. Key features: Integrated AI platform, generative AI support, end-to-end workflows.
- **Azure AI Metrics Advisor**: Monitors metrics and diagnoses issues. Key features: Anomaly detection, root cause analysis.
- **Azure Machine Learning**: Enterprise-grade end-to-end ML lifecycle service. Key features: Automated ML, model catalog (including OpenAI, Hugging Face), prompt flow for LLM workflows, MLOps, fine-tuning; supports Python, CLI, notebooks; new in 2026: Enhanced generative AI integration with Azure OpenAI.
- **Azure AI Services (formerly Cognitive Services)**: Pre-built APIs for AI capabilities. Sub-services: Vision (object detection, OCR), Speech (speech-to-text, translation), Language (NLP, sentiment analysis), Translator (100+ languages), Document Intelligence (form recognition), Anomaly Detector; key features: REST APIs, SDKs for standard languages; regional availability.
- **Azure OpenAI Service**: Access to models like GPT for generative AI. Key features: Text generation, conversational AI, enterprise-grade security; integrates with Azure ML for fine-tuning.
- **Azure AI Vision**: Image/video processing. Key features: Object detection, face recognition, content categorization.
- **Azure AI Custom Vision**: Custom image recognition models. Key features: Build/deploy/improve models with low code.
- **Azure AI Speech**: Speech services. Key features: Speech-to-text, text-to-speech, speaker recognition.
- **Azure Bot Service**: Conversational AI bots. Key features: Integration with channels like Teams; supports natural language.
- **Azure AI Search (formerly Cognitive Search)**: AI-powered search. Key features: Indexing, semantic search over documents.
- **Azure AI Infrastructure**: Hardware for ML workloads. Key features: Scalable compute, GPUs.

## Analytics

Azure Analytics services enable data ingestion, processing, storage, and visualization for big data, real-time insights, and business intelligence. They integrate with AI for advanced analytics.

- **Azure Synapse Analytics**: Limitless analytics with fast insights. Key features: Unified data warehouse, big data processing, integration with Power BI.
- **Azure Databricks**: Managed Apache Spark platform. Key features: Collaborative notebooks, optimized for Azure; supports ML, ETL.
- **HDInsight**: Managed Hadoop/Spark service. Key features: 99.9% SLA, enterprise-grade big data processing.
- **Azure Data Factory**: Data integration/ETL service. Key features: Orchestrate data movement/transformation; 90+ connectors.
- **Azure Stream Analytics**: Real-time IoT data processing. Key features: SQL-like queries, millions of events/sec.
- **Data Lake Analytics**: On-demand analytics jobs. Key features: Pay-per-job, security, U-SQL support.
- **Azure Analysis Services**: Enterprise analytics engine. Key features: OLAP/tabular models for BI.
- **Event Hubs**: Telemetry ingestion. Key features: Hyper-scale event collection/storage.
- **Azure Data Explorer**: Scalable data exploration. Key features: Kusto Query Language (KQL), time-series analysis.
- **Azure Data Share**: Secure big data sharing. Key features: External organization collaboration.
- **Azure Time Series Insights**: IoT analytics platform. Key features: Monitor/visualize industrial data at scale.
- **Microsoft Graph Data Connect**: Connector for Microsoft 365 data. Key features: High-throughput data copy to Azure.
- **Azure Chaos Studio**: Chaos engineering for resilience. Key features: Controlled experiments.

## Compute

Azure Compute provides scalable resources for running applications, from VMs to serverless options, with hybrid support.

- **Virtual Machines**: Provision Linux/Windows VMs. Key features: On-demand scaling, hybrid support, security.
- **Windows Server**: Host/manage Windows VMs. Key features: Hybrid/cloud hosting.
- **Virtual Machine Scale Sets**: Autoscaling VMs. Key features: High availability, thousands of VMs/min.
- **Azure Spot Virtual Machines**: Discounted unused capacity. Key features: Cost savings for interruptible workloads.
- **Azure Kubernetes Service (AKS)**: Managed Kubernetes. Key features: Container orchestration, scaling.
- **Azure Functions**: Serverless event-driven compute. Key features: Auto-scaling, pay-per-execution.
- **App Service**: Managed platform for web/mobile apps. Key features: Quick deployment, auto-scaling.
- **Azure Container Instances**: Run containers simply. Key features: Single-command deployment.
- **Batch**: Job scheduling. Key features: Scale to thousands of VMs for HPC.
- **Cloud Services**: Scalable apps/APIs. Key features: High availability, focus on apps not hardware.
- **Azure Dedicated Host**: Dedicated physical servers. Key features: Isolation for compliance.
- **Azure Compute Fleet**: Provision/manage compute at scale (Preview in 2026). Key features: Large-scale capacity management.
- **Azure Container Apps**: Serverless containers. Key features: Microservices support.
- **Nutanix Cloud Clusters**: Nutanix workload optimization. Key features: Migration, disaster recovery.

## Storage

Azure Storage offers durable, scalable solutions for various data types, with security and analytics integration.

- **Azure Disk Storage**: Block storage for apps. Key features: High-performance, durable.
- **Azure Blob Storage**: Object storage. Key features: Scalable for cloud-native, archives, ML; secure.
- **Azure Data Lake Storage**: Data lake for analytics. Key features: High-performance, hierarchical namespace.
- **Azure Files**: Cloud file shares. Key features: Serverless, enterprise-grade.
- **Azure NetApp Files**: NetApp-powered shares. Key features: Enterprise performance.
- **Azure File Sync**: Hybrid caching. Key features: On-premises data sync.
- **Azure Stack Edge**: Edge data transfer. Key features: Cloud gateway.
- **Azure Data Box**: Data transfer appliances. Key features: Offline/online transfers.
- **Azure Elastic SAN**: Cloud-native SAN. Key features: End-to-end on-premises-like experience.
- **Azure Container Storage**: Persistent volumes for containers. Key features: Stateful app support.
- **Azure Storage Actions**: Data management at scale. Key features: Task automation.
- **Azure Storage Discovery**: Insights/monitoring. Key features: Visibility for strategy.

## Databases

Azure Databases provide managed relational/NoSQL options with high availability and scalability.

- **Azure SQL Database Hyperscale**: Scalable SQL at open-source prices. Key features: AI-ready, relational.
- **Azure SQL Database**: Managed intelligent SQL. Key features: Built-in AI, evergreen updates.
- **Azure SQL Managed Instance**: Modernized SQL Server. Key features: Always-up-to-date, migration ease.
- **SQL Server on Azure VMs**: SQL workloads with OS access. Key features: Easy migration.
- **Azure HorizonDB**: PostgreSQL for performance. Key features: Mission-critical scaling.
- **Azure Database for PostgreSQL**: Managed PostgreSQL. Key features: Latest versions, 64 TB storage, 99.99% SLA.
- **Azure Database for MySQL**: Managed MySQL with scaling. Key features: Elastic, relational.
- **Oracle Database@Azure**: Oracle workloads on Azure. Key features: Best of both ecosystems.
- **Azure Cosmos DB for NoSQL**: Native document API. Key features: Unlimited scale, 99.999% SLA.
- **Azure DocumentDB**: MongoDB-compatible NoSQL. Key features: AI apps, multicloud.
- **Azure Managed Instance for Apache Cassandra**: Scalable Cassandra. Key features: Managed clusters.
- **MongoDB Atlas on Azure**: Managed MongoDB Enterprise. Key features: Full features.
- **Azure Managed Redis**: In-memory caching. Key features: Scalable performance.

## Identity and Security

Azure Identity manages access with Zero Trust, while Security protects against threats. Combined, they ensure secure, compliant environments.

### Identity
- **Microsoft Entra ID (formerly Azure AD)**: Cloud IAM service. Key features: Single sign-on, MFA, conditional access; supports work/school/personal accounts.
- **Microsoft Entra ID B2C**: Consumer IAM. Key features: Social/local account sign-in.
- **Microsoft Entra Domain Services**: Managed domain without controllers. Key features: Join VMs to domain.
- **Managed Identities**: Automatic identities for resources. Key features: System/user-assigned; credential-free auth; supports VMs, AKS.
- **Service Principals**: App identities. Key features: Workload authentication.
- **Microsoft Entra Privileged Identity Management (PIM)**: Manage privileged access. Key features: Just-in-time roles, reviews.
- **Microsoft Entra Access Reviews**: Group/app/role management. Key features: Efficient reviews.

### Security
- **Azure Firewall**: Native firewall. Key features: High availability, no maintenance.
- **Azure DDoS Protection**: DDoS mitigation. Key features: Resource protection.
- **Azure Web Application Firewall**: Web app security. Key features: Cloud-native WAF.
- **Azure Bastion**: Secure RDP/SSH. Key features: Private access.
- **Azure Key Vault (Premium/Managed HSM/Cloud HSM)**: Key/secret management. Key features: Encryption, private networks.
- **Microsoft Cloud Security Benchmark**: Multicloud best practices. Key features: Recommendations.
- **Multifactor Authentication Enforcement**: Effective security measure. Key features: Org-wide enablement.
- **Azure Local**: Distributed infrastructure management. Key features: Azure Arc integration.
- **Microsoft Defender for Cloud**: Multicloud/hybrid security. Key features: Code-to-cloud protection.
- **Microsoft Sentinel**: SIEM/SOAR. Key features: Intelligent analytics, scalable.
- **Microsoft Purview**: Data protection/governance. Key features: Unified compliance.
- **Microsoft Security Copilot**: AI assistant for ops. Key features: Generative AI for security/IT.

## Integration

Azure Integration connects apps, data, and services across environments.

- **Logic Apps**: Workflow orchestration. Key features: Connect 100s of services, serverless.
- **Service Bus**: Messaging workflows. Key features: Secure hybrid connectivity.
- **API Management**: API publishing. Key features: Secure exposure, analytics.
- **Event Grid**: Event routing. Key features: Pub-sub model, third-party integration.
- **Azure Functions**: Serverless orchestration. Key features: Event-driven.
- **Azure Data Factory**: ETL/ELT. Key features: 90+ connectors, pipelines.

## Developer Tools and DevOps

Azure Developer Tools aid coding/debugging/deployment, while DevOps focuses on CI/CD and collaboration.

### Developer Tools
- **Visual Studio**: Full IDE for cloud apps. Key features: Debug/deploy/diagnose; Azure credits via subscriptions.
- **Visual Studio Code**: Lightweight editor. Key features: Extensions for Azure; supports Node.js/Java; streamlined for serverless/containers.
- **Azure SDKs**: Language-specific tools. Key features: .NET, Java, Python, Node.js, Go; management/deployment.
- **Azure CLI**: Command-line management. Key features: Scripting/automation.
- **Azure PowerShell**: Scripting for Windows. Key features: Resource interaction.
- **Azure Developer CLI (azd)**: Simplified dev workflows. Key features: Templates, provisioning.
- **Azure Storage Explorer**: Storage management. Key features: File/blob/queue handling.
- **Azure App Testing**: High-scale tests. Key features: Quality/performance insights.

### DevOps
- **Azure DevOps**: End-to-end pipeline. Key features: Code sharing, work tracking, CI/CD; integrates with GitHub.
- **Azure DevOps Projects**: Quick CI/CD setup. Key features: Any language/app to Azure.
- **App Center**: Mobile app lifecycle. Key features: Build/test/distribute for iOS/Android/Windows/macOS.
- **Azure Lab Services**: Lab environments. Key features: Classrooms/trials/dev/testing.
- **Azure Monitor**: Observability. Key features: Apps/infra/network monitoring.
- **Azure DevTest Labs**: Cloud envs. Key features: Templates, cost management.
- **GitHub Enterprise**: Scaled innovation. Key features: Azure integration.
- **GitHub Advanced Security**: Security fixes. Key features: Collaboration, risk reduction.
- **GitHub Copilot**: AI developer tool. Key features: Code suggestions, velocity boost.

This should provide a solid foundation for your document. If you need expansions, code examples, or details on pricing/compliance, let me know!
