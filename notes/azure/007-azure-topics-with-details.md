<!-- part: Azure Fundamentals & Service Overviews -->
# Azure Topics in Detail — Step-by-Step Procedures for Key Services
> From your notes · Azure · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A guide to getting started with 2 to 4 representative services in each Azure category: AI, Analytics, Compute, Storage, Databases, Identity and Security, Integration, and DevOps. Each service has a step-by-step creation procedure (portal clicks) with prerequisites, and some are only general guidance.

```mermaid
flowchart LR
    A["Azure categories"] --> AI["AI: Azure ML, OpenAI"]
    A --> AN["Analytics: Synapse, Data Factory, Databricks"]
    A --> CO["Compute: VM, App Service, AKS, Functions"]
    A --> ST["Storage: Blob, Data Lake"]
    A --> DB["Databases: SQL Database, Cosmos DB"]
    A --> ID["Security: Entra ID, Key Vault, Defender"]
    A --> IN["Integration: Logic Apps, API Management"]
    A --> DV["DevOps: Azure DevOps, Visual Studio"]
```

### Key points
- **Azure Machine Learning**: create a workspace with a unique name, subscription, resource group and region; a hub can supply these settings.
- **Azure OpenAI**: upgrade the `openai` library, create a client with key and base URL, call `responses.create` with your deployment name, and keep keys in Key Vault.
- **Synapse**: needs a Data Lake Storage Gen2 account and file system as primary storage; Data Factory V2 needs a globally unique name.
- **Virtual Machines**: pick image, admin account and inbound ports (RDP 3389), then Review + create.
- **App Service**: publish a .NET app from Visual Studio by creating a hosting plan and a unique app name.
- **AKS**: Dev/Test preset, Free tier, and a node pool (Ubuntu, D2s_v5 size).
- **Blob Storage**: create a container (lowercase name, private by default), then upload and download block blobs.
- **Azure SQL Database**: single database with serverless General Purpose, firewall rule for your client IP, and the AdventureWorksLT sample.
- **Cosmos DB**: NoSQL account, then a container in Data Explorer with a partition key and autoscale RU/s.
- **Key Vault and Entra ID**: Key Vault stores secrets (Generate/Import); Entra ID tenants are created under Manage tenants.
- **Logic Apps**: Consumption workflow with an RSS trigger and an email action; remember some procedures are general, so verify on Microsoft Learn.

### Quick example
```bash
az group create -n rg-demo -l eastus
az keyvault create -n kv-demo-12345 -g rg-demo
az keyvault secret set --vault-name kv-demo-12345 -n DbPassword --value "S3cret!"
az keyvault secret show --vault-name kv-demo-12345 -n DbPassword --query value -o tsv
# Azure Topics in Detail — Step-by-Step Procedures for Key Services
```

> [!TIP]
> Show you can turn each portal procedure into a CLI or Bicep step, and never hardcode keys: interviewers favor repeatable infrastructure and Key Vault over clicking and secrets in code.
<!-- visual:end -->

## Detailed Guide to Selected Azure Categories and Services with Step-by-Step Procedures

Hello Sivaraman! Building on the previous overview, this section expands each Azure category with **step-by-step procedures** for key services. These procedures are based on official Microsoft documentation (as of January 2026) and focus on getting started, such as creating resources, basic setup, and initial usage. For services where detailed steps weren't directly available from the sources, I've provided general guidance based on standard practices.

I've selected 2–4 representative services per category for procedures to keep the document focused and actionable. Procedures include prerequisites where relevant. Always verify in the Azure Portal for the latest UI changes, and ensure you have an active Azure subscription.

## Azure AI (AI + Machine Learning)

Azure AI services enable intelligent app development. Below are procedures for key services like Azure Machine Learning and Azure OpenAI Service.

- **Azure Machine Learning**: Enterprise-grade ML lifecycle service.
  - **Key Features**: Automated ML, model catalog, MLOps, generative AI integration.
  - **Step-by-Step Procedure for Creating a Workspace**:
    1. Sign in to [Azure Machine Learning studio](https://ml.azure.com).
    2. Select **Create workspace**.
    3. Provide the following information to configure your new workspace:
       - **Workspace name**: Enter a unique name that identifies your workspace. Names must be unique within the resource group. Use a name that's easy to recall and differentiate from workspaces created by others. The workspace name is case-insensitive.
       - **Friendly name**: This name isn't restricted by Azure naming rules. You can use spaces and special characters in this name.
       - **Hub**: A hub lets you group related workspaces and share resources. If you have access to a hub, select it here. If you don't have access to a hub, leave this blank.
    4. If you didn't select a hub, provide the advanced settings. If you selected a hub, these values are taken from the hub:
       - **Subscription**: Select the Azure subscription that you want to use.
       - **Resource group**: Use an existing resource group in your subscription or enter a name to create a new one. A resource group holds related resources for an Azure solution. You need the Contributor or Owner role to use an existing resource group.
       - **Region**: Select the Azure region closest to your users and data to create your workspace.
    5. Select **Create** to create the workspace.
    - **Prerequisites**: An Azure account with an active subscription.
    - **Key Notes**: This creates a workspace along with all required resources. For more customization, use the Azure portal.

- **Azure OpenAI Service**: Access to models like GPT for generative AI.
  - **Key Features**: Text generation, conversational AI, enterprise-grade security.
  - **Step-by-Step Procedure for Getting Started**:
    1. **Upgrade the OpenAI library**: Run the command `pip install --upgrade openai` to ensure access to the responses API commands.
    2. **Set up the client**: Create an instance of the OpenAI client with your Azure OpenAI credentials, specifying the API key and base URL. For example, in Python:
       ```
       import os
       from openai import OpenAI

       client = OpenAI(
           api_key=os.getenv("AZURE_OPENAI_API_KEY"),
           base_url="https://YOUR-RESOURCE-NAME.openai.azure.com/openai/v1/"
       )
       ```
       Replace `YOUR-RESOURCE-NAME` with your actual Azure OpenAI resource name.
    3. **Make the first API call**: Use the client to create a response by calling `client.responses.create()`, specifying the model deployment name, and input. For example:
       ```
       response = client.responses.create(
           model="gpt-4.1-nano",  # Replace with your model deployment name
           input="This is a test."
       )
       ```
    4. **Handle the response**: Print or process the response, such as `print(response.model_dump_json(indent=2))`, to view the output.
    - **Prerequisites**: An Azure subscription, Azure OpenAI resource created, and Python environment.
    - **Key Notes**: Store API keys securely (e.g., in Azure Key Vault) and avoid hardcoding them in code.

- **Azure AI Services**: Pre-built APIs for vision, speech, etc.
  - **Key Features**: REST APIs, SDKs for various languages.
  - **Step-by-Step Procedure**: (General based on standard setup) 1. Create a resource in Azure Portal under AI + Machine Learning > Azure AI Services. 2. Note the endpoint and key. 3. Use SDKs (e.g., Python: `pip install azure-ai-vision`) to call APIs like Computer Vision for image analysis.

## Analytics

Services for data processing and insights.

- **Azure Synapse Analytics**: Unified analytics for big data.
  - **Key Features**: Data warehouse, big data processing, Power BI integration.
  - **Step-by-Step Procedure for Creating a Workspace**:
    1. Open the Azure portal at https://portal.azure.com, and at the top, search for Synapse.
    2. In the search results, under Services, select Azure Synapse Analytics.
    3. Select Create to create a workspace.
    4. On the Basics tab, give the workspace a unique name.
    5. You need an Azure Data Lake Storage Gen2 account to create a workspace. The simplest choice is to create a new one. If you want to reuse an existing one, you need to perform extra configuration:
       - Option 1: Create a new Data Lake Storage Gen2 account:
         1. Under Select Data Lake Storage Gen 2 > Account Name, select Create New. Provide a global unique name.
         2. Under Select Data Lake Storage Gen 2 > File system name, select File System and name it users.
       - Option 2: See the instructions in Prepare an existing storage account for use with Azure Synapse Analytics.
    6. Your Azure Synapse Analytics workspace uses this storage account as the primary storage account and the container to store workspace data.
    7. Select Review + create > Create. Your workspace is ready in a few minutes.

- **Azure Data Factory**: ETL service for data integration.
  - **Key Features**: Orchestrate data movement; 90+ connectors.
  - **Step-by-Step Procedure for Creating a Data Factory**:
    1. Open the Microsoft Edge or Google Chrome web browser.
    2. Go to the [page for data factories in the Azure portal](https://portal.azure.com/#browse/Microsoft.DataFactory%2FdataFactories).
    3. Select **Create**.
    4. For **Resource group**, select an existing resource group or select **Create new** and enter a name.
    5. For **Region**, select a supported location for the data factory.
    6. For **Name**, enter a globally unique name (e.g., `<yourname>ADFTutorialDataFactory`).
    7. For **Version**, select **V2**.
    8. Select **Review + create**, then select **Create** after validation.
    9. After creation, select **Go to resource**.
    - **For a Simple Pipeline**: Use the Author & Monitor UI to create datasets, linked services, and pipelines (detailed in docs).

- **Azure Databricks**: Managed Apache Spark platform.
  - **Key Features**: Collaborative notebooks, ML support.
  - **Step-by-Step Procedure for Getting Started** (General based on standard practices):
    1. In Azure Portal, search for Azure Databricks and create a workspace.
    2. Configure subscription, resource group, workspace name, and region.
    3. Launch the workspace and create a cluster (select compute size, runtime).
    4. Create a notebook, attach to the cluster, and run code (e.g., Spark SQL query).

## Compute

Scalable resources for apps.

- **Azure Virtual Machines (VMs)**: Scalable VMs.
  - **Key Features**: Hybrid support, security.
  - **Step-by-Step Procedure for Creating a Windows VM**:
    1. Enter *virtual machines* in the search.
    2. Under **Services**, select **Virtual machines**.
    3. In the **Virtual machines** page, select **Create** and then **Azure virtual machine**. The **Create a virtual machine** page opens.
    4. Under **Instance details**, enter *myVM* for the **Virtual machine name** and choose *Windows Server 2022 Datacenter: Azure Edition - x64 Gen 2* for the **Image**. Leave the other defaults.
    5. Under **Administrator account**, provide a username, such as *azureuser* and a password. The password must be at least 12 characters long and meet the defined complexity requirements.
    6. Under **Inbound port rules**, choose **Allow selected ports** and then select **RDP (3389)** and **HTTP (80)** from the drop-down.
    7. Leave the remaining defaults and then select the **Review + create** button at the bottom of the page.
    8. After validation runs, select the **Create** button at the bottom of the page.
    9. After deployment is complete, select **Go to resource**.

- **Azure App Service**: PaaS for web apps.
  - **Key Features**: Auto-scaling, quick deployment.
  - **Step-by-Step Procedure for Deploying a .NET App**:
    1. In **Solution Explorer**, right-click the **MyFirstAzureWebApp** project and select **Publish**.
    2. In **Publish**, select **Azure** and then select **Next**.
    3. Choose the **Specific target**, either **Azure App Service (Linux)** or **Azure App Service (Windows)**. Select **Next**.
       - Important: When targeting ASP.NET Framework 4.8, use **Azure App Service (Windows)**.
    4. Select **Add an account** or **Sign in** to sign in to your Azure subscription. If already signed in, select the desired account.
    5. Select **Create new**.
    6. For **Subscription**, accept the listed subscription or select a new one from the drop-down list.
    7. For **Resource group**, select **New**. In **New resource group name**, enter *myResourceGroup* and select **OK**.
    8. For **Hosting Plan**, select **New**.
    9. In the **Hosting Plan: Create new** dialog, enter the values:
       - **Hosting Plan**: *MyFirstAzureWebAppPlan*
       - **Location**: *West Europe*
       - **Size**: Choose the lowest tier.
    10. In **Name**, enter a unique app name (characters a-z, A-Z, 0-9, and -). Accept the automatically generated unique name if desired.
    11. Select **Create** to create the Azure resources.
    12. In the **Publish** dialog, ensure the new App Service app is selected, then select **Finish**.
    13. In the **Publish** page, select **Publish**. If a warning appears, select **Continue**.
    14. Visual Studio builds, packages, and publishes the app to Azure, then launches the app in the default browser.

- **Azure Kubernetes Service (AKS)**: Managed Kubernetes.
  - **Key Features**: Container orchestration.
  - **Step-by-Step Procedure for Creating a Cluster**:
    1. Sign in to the Azure portal.
    2. On the Azure portal home page, select **Create a resource**.
    3. In the **Categories** section, select **Infrastructure Services** > **Azure Kubernetes Service (AKS)**.
    4. On the **Basics** tab, configure the following settings:
       - Under **Project details**:
         - **Subscription**: Select the Azure subscription you want to use for this AKS cluster.
         - **Resource group**: Select **Create new**, enter a resource group name, like *myResourceGroup*, and then select **Ok**.
       - Under **Cluster details**:
         - **Cluster preset configuration**: Select **Dev/Test**.
         - **Kubernetes cluster name**: Enter a cluster name, like *myAKSCluster*.
         - **Region**: Select a region, like *East US 2*.
         - **Fleet manager**: **None**
         - **Availability zones**: **None**. Deselect any selected zones.
         - **AKS pricing tier**: Select **Free**.
         - Leave the default values for the remaining settings, and select **Next**.
    5. On the **Node pools** tab, configure the following settings:
       - Select **Add node pool** and select **Add a Virtual Machine Scale Set node pool**.
       - **Name**: Enter a name like *nplinux*.
       - **Mode**: Select **User**.
       - **OS SKU**: Select **Ubuntu Linux**.
       - **Availability zones**: Select **None**.
       - Leave the **Enable Azure Spot instances** checkbox unchecked.
       - **Node size**: Select **Choose a size**. On the **Select a VM size** page, search for **D2s_v5**, select that VM size, and **Select**.
       - Use the default values for the remaining settings, and select **Add**.
    6. Select **Review + create** to run validation on the cluster configuration. After validation completes, select **Create**.

- **Azure Functions**: Serverless compute.
  - **Key Features**: Event-driven, pay-per-execution.
  - **Step-by-Step Procedure** (General): 1. Create a function app in Portal. 2. Choose runtime stack (e.g., .NET). 3. Add functions via code or templates. 4. Configure triggers/bindings.

## Storage

Durable storage solutions.

- **Azure Blob Storage**: Object storage.
  - **Key Features**: Scalable for unstructured data.
  - **Step-by-Step Procedure for Creating and Using**:
    1. Navigate to your new storage account in the Azure portal.
    2. In the left menu for the storage account, scroll to the Data storage section, then select Containers.
    3. Select the + Container button.
    4. Type a name for your new container. The container name must be lowercase, must start with a letter or number, and can include only letters, numbers, and the dash (-) character.
    5. Set the level of anonymous access to the container. The default level is Private (no anonymous access).
    6. Select Create to create the container.
    - **Upload a block blob**:
      1. In the Azure portal, navigate to the container you created.
      2. Select the container to show a list of blobs it contains.
      3. Select the Upload button to open the upload blade and browse your local file system to find a file to upload as a block blob. Optionally expand the Advanced section to configure other settings for the upload operation.
      4. Select the Upload button to upload the blob.
      5. Upload as many blobs as you like in this way. The new blobs are now listed within the container.
    - **Download a block blob**:
      1. Navigate to the list of blobs that you uploaded.
      2. Right-click the blob you want to download, and select Download.

- **Azure Data Lake Storage**: Big data storage.
  - **Key Features**: High-performance, hierarchical namespace.
  - **Step-by-Step Procedure for Creating an Account** (General based on standard practices, as specific doc not found):
    1. In Azure Portal, search for Storage accounts > Create.
    2. Select Advanced > Enable hierarchical namespace (for Gen2).
    3. Configure basics (subscription, resource group, name, region).
    4. Review + create.

## Databases

Managed databases.

- **Azure SQL Database**: Managed relational database.
  - **Key Features**: Built-in AI, evergreen updates.
  - **Step-by-Step Procedure for Creating a Single Database**:
    1. Go to the Azure SQL hub at aka.ms/azuresqlhub. In the pane for Azure SQL Database, select Show options.
    2. In the Azure SQL Database options window, select Create SQL Database.
    3. On the Basics tab of the Create SQL Database form, under Project details, select the desired Azure Subscription.
    4. For Resource group, select Create new, enter myResourceGroup, and select OK.
    5. For Database name, enter mySampleDatabase.
    6. For Server, select Create new, and fill out the New server form with the following values: Server name: Enter mysqlserver, and add some characters for uniqueness; Location: Select a location from the dropdown list; Authentication method: Select Use SQL authentication; Password: Enter a password that meets requirements, and enter it again in the Confirm password field. Select OK.
    7. Leave Want to use SQL elastic pool set to No.
    8. For Workload environment, specify Development for this exercise.
    9. Under Compute + storage, select Configure database.
    10. Leave Service tier set to General Purpose (Most budget-friendly, serverless compute) and set Compute tier to Serverless. Select Apply.
    11. Under Backup storage redundancy, choose a redundancy option for the storage account where your backups will be saved.
    12. Select Next.
    13. On the Networking tab, for Connectivity method, select Public endpoint.
    14. For Firewall rules, set Add current client IP address to Yes. Leave Allow Azure services and resources to access this server set to No.
    15. Under Connection policy, choose the Default connection policy, and leave the Minimum TLS version at the default of TLS 1.2.
    16. Select Next.
    17. On the Additional settings tab, in the Data source section, for Use existing data, select Sample. This creates an AdventureWorksLT sample database.
    18. Select Review + create.
    19. On the Review + create page, after reviewing, select Create.

- **Azure Cosmos DB**: Globally distributed NoSQL.
  - **Key Features**: Multi-model, 99.999% SLA.
  - **Step-by-Step Procedure for Creating an Account and Database**:
    1. Sign in to the Azure portal (https://portal.azure.com).
    2. Enter *Azure Cosmos DB* in the global search bar.
    3. Within **Services**, select **Azure Cosmos DB**.
    4. In the **Azure Cosmos DB** pane, select **Create**, and then **Azure Cosmos DB for NoSQL**.
    5. Within the **Basics** pane, configure the following options, and then select **Review + create**: Subscription (select your Azure subscription), Resource Group (create a new resource group or select an existing resource group), Account Name (provide a globally unique name), Availability Zones (disable), Location (select a supported Azure region for your subscription).
    6. On the **Review + create** pane, wait for validation of your account to finish successfully, and then select **Create**.
    7. The portal automatically navigates to the **Deployment** pane. Wait for the deployment to complete.
    8. Once the deployment is complete, select **Go to resource** to navigate to the new Azure Cosmos DB for NoSQL account.
    9. In the account resource pane, select **Data Explorer** in the service menu.
    10. In the **Data Explorer** pane, select the **New Container** option.
    11. In the **New Container** dialog, configure the following values and then select **OK**: Database (create new), Database id (cosmicworks), Share throughput across containers (do not select), Container id (employees), Partition key (department/name), Container throughput (autoscale) (autoscale), Container Max RU/s (1000).

## Identity and Security

Secure access and protection.

### Identity
- **Microsoft Entra ID**: Cloud IAM.
  - **Key Features**: SSO, MFA.
  - **Step-by-Step Procedure for Creating a Tenant**:
    1. Sign in to the Azure portal.
    2. From the Azure portal menu, select Microsoft Entra ID.
    3. Navigate to Entra ID > Overview > Manage tenants.
    4. Select Create.
    5. On the Basics tab, select the type of tenant you want to create, either Microsoft Entra ID or Microsoft Entra ID (B2C).
    6. Select to move to the Configuration tab.
    7. On the Configuration tab, enter the following information:
       - Type your desired Organization name into the Organization name box.
       - Type your desired Initial domain name into the Initial domain name box.
       - Select your desired Country/Region or leave the United States option in the Country or region box.
    8. Select Next: Review + Create. Review the information you entered and if the information is correct, select Create in the lower left corner.

### Security
- **Azure Key Vault**: Secret management.
  - **Key Features**: Encryption, private networks.
  - **Step-by-Step Procedure for Creating and Adding a Secret**:
    1. Sign in to the Azure portal.
    2. From the Azure portal menu, or from the Home page, select Create a resource.
    3. In the Search box, enter Key Vault.
    4. From the results list, choose Key Vault.
    5. On the Key Vault section, choose Create.
    6. On the Create key vault section, provide the following information:
       - Name: A unique name is required (e.g., Contoso-vault2).
       - Subscription: Choose a subscription.
       - Under Resource Group, choose Create new and enter a resource group name.
       - In the Location pull-down menu, choose a location.
       - Leave the other options to their defaults.
    7. Select Create.
    - **To Add a Secret**: After creating the vault, access the vault in the Azure portal using its name (e.g., Contoso-vault2). Navigate to the Secrets section within the vault. Select Generate/Import to add a secret, providing the secret value and necessary details.

- **Microsoft Defender for Cloud**: Security management.
  - **Key Features**: Code-to-cloud protection.
  - **Step-by-Step Procedure for Enabling** (General, as specific doc not found): 1. In Azure Portal, search for Defender for Cloud. 2. Enable plans (e.g., Foundational CSPM). 3. Onboard subscriptions or resources. 4. Review recommendations.

## Integration

Connect apps and data.

- **Azure Logic Apps**: Workflow automation.
  - **Key Features**: Serverless, connectors.
  - **Step-by-Step Procedure for Creating Your First Logic App**:
    1. In the Azure portal, sign in with your Azure account.
    2. In the Azure portal search box, enter logic app, and select Logic apps.
    3. On the Logic apps page toolbar, select Add.
    4. On the Create Logic App page, select Consumption (Multi-tenant) > Select.
    5. On the Basics tab, provide the following information for your logic app resource:
       - Subscription: Your Azure subscription name.
       - Resource Group: The Azure resource group where you create your logic app and related resources.
       - Logic App name: Provide a name for your logic app resource.
       - Region: The Azure datacenter region for your logic app.
       - Enable log analytics: Keep the default selection (No).
       - Workflow type: Stateful.
    6. Select Review + create, confirm all the provided information, and select Create.
    7. After Azure successfully deploys your logic app resource, select Go to resource.
    8. On the logic app resource sidebar, under Development Tools, select the designer to open the workflow.
    9. Add the RSS trigger named When a feed item is published.
    10. On the trigger pane, provide the following information:
        - The RSS feed URL: The RSS feed URL to monitor.
        - Chosen property will be used to determine which items are new: PublishDate.
        - Interval: 30.
        - Frequency: Minute.
        - Time zone: The time zone to use for checking the RSS feed.
        - Start time: The start time to use for checking the RSS feed.
    11. Save your workflow by selecting Save on the designer toolbar.
    12. On the designer toolbar, select Code view.
    13. In the code editor, find the line "feedUrl": "@{encodeURIComponent(encodeURIComponent('https://feeds.content.dowjones.io/public/rss/RSSMarketsMain'))}" and remove the extra encodeURIComponent() function so that it has only one instance.
    14. Save your changes by selecting Save on the code view toolbar.
    15. Return to the designer by selecting Designer on the code view toolbar.
    16. Add a connector action that sends email, such as the Office 365 Outlook connector action named Send an email.
    17. If prompted, sign in and authenticate your identity for the email service.
    18. In the action information pane, provide the following information:
        - In the To box, enter the recipient's email address.
        - In the Subject box, enter New RSS item: and select Feed title from the dynamic content list under When a feed item is published.
        - In the Body box, enter descriptive text followed by corresponding outputs from the RSS trigger, such as Title: Feed title, Date published: Feed published on, Link: Primary feed link.
    19. Save your workflow.

- **Azure API Management**: API publishing.
  - **Key Features**: Secure exposure, analytics.
  - **Step-by-Step Procedure for Setting Up** (General): 1. In Portal, create an API Management instance (subscription, resource group, name). 2. Import APIs (e.g., from OpenAPI spec). 3. Add policies, products, and subscriptions.

## Developer Tools and DevOps

Tools for building and CI/CD.

- **Azure DevOps**: End-to-end pipelines.
  - **Key Features**: CI/CD, repos, boards.
  - **Step-by-Step Procedure for Getting Started** (General, as specific doc not found): 1. Sign up at dev.azure.com. 2. Create an organization. 3. Create a project (e.g., Agile type). 4. Set up repos, pipelines, and boards.

- **Visual Studio**: IDE for Azure apps.
  - **Key Features**: Debug/deploy.
  - **Step-by-Step Procedure for Integrating with Azure** (General): 1. Install Visual Studio with Azure workload. 2. Sign in to Azure account in VS (Tools > Account Settings). 3. Use Cloud Explorer to manage resources. 4. Publish apps to Azure (right-click project > Publish > Azure target).

This completes the guide with procedures. If you need more details or procedures for additional services, let me know!

<!-- examples:start -->
## More examples & practice

The note gives portal click-paths. These examples do the same jobs with the Azure CLI and a little code, so the steps are repeatable and can be put in a script or a pipeline.

### Example 1 — The Azure SQL Database procedure as CLI commands
The note's 19 portal steps create a serverless General Purpose database with a firewall rule and the AdventureWorksLT sample. Here is the same thing in four commands.
```bash
RG=rg-sqldemo
SERVER=mysqlserver-$RANDOM            # server names are globally unique
MYIP=$(curl -s https://api.ipify.org)

az group create -n $RG -l westeurope

az sql server create -g $RG -n $SERVER -l westeurope \
  --admin-user sqladmin --admin-password "$SQL_ADMIN_PASSWORD"

az sql db create -g $RG -s $SERVER -n mySampleDatabase \
  --edition GeneralPurpose --compute-model Serverless --family Gen5 \
  --capacity 1 --auto-pause-delay 60 \
  --sample-name AdventureWorksLT

az sql server firewall-rule create -g $RG -s $SERVER -n my-client-ip \
  --start-ip-address $MYIP --end-ip-address $MYIP
```
```text
Server FQDN: mysqlserver-18342.database.windows.net
Database:    mySampleDatabase  (GeneralPurpose, Serverless, auto-pause after 60 min)
```
> [!WARNING]
> Read the password from an environment variable or Key Vault. Never type it into a script that is committed to Git.

**Why it matters:** `--auto-pause-delay 60` is what makes serverless cheap for learning: compute stops after an hour of inactivity and you pay only for storage.

### Example 2 — Cosmos DB: the account, database and container as code
The note's portal steps end with database `cosmicworks`, container `employees`, partition key `department/name` and autoscale up to 1000 RU/s.
```bash
az cosmosdb create -g rg-cosmos -n cosmos-learn-4821 \
  --locations regionName=westeurope failoverPriority=0 isZoneRedundant=False

az cosmosdb sql database create -g rg-cosmos -a cosmos-learn-4821 -n cosmicworks

az cosmosdb sql container create -g rg-cosmos -a cosmos-learn-4821 -d cosmicworks \
  -n employees --partition-key-path "/department/name" --max-throughput 1000
```
Now add and read an item from C#:
```csharp
using Azure.Identity;
using Microsoft.Azure.Cosmos;

var client = new CosmosClient("https://cosmos-learn-4821.documents.azure.com:443/",
                              new DefaultAzureCredential());
var container = client.GetContainer("cosmicworks", "employees");

var employee = new Employee("e-1", new Department("Engineering"), "Asha");
await container.CreateItemAsync(employee, new PartitionKey("Engineering"));

var read = await container.ReadItemAsync<Employee>("e-1", new PartitionKey("Engineering"));
Console.WriteLine($"{read.Resource.Name} in {read.Resource.Department.Name}");

public record Department(string Name);
public record Employee(string id, Department Department, string Name);
```
```text
Asha in Engineering
```
**Why it matters:** The partition key path `/department/name` points into a nested property. The value in `PartitionKey(...)` must be that property's value. Data-plane access with `DefaultAzureCredential` needs the Cosmos DB data-plane role to be assigned first.

### Example 3 — Blob Storage: create a container, upload and download with a signed-in identity
The portal steps create a private container and then upload and download a block blob.
```bash
ACCOUNT=stblobdemo4821

az storage account create -g rg-demo -n $ACCOUNT -l westeurope --sku Standard_LRS

# Container names must be lowercase; public access is off by default
az storage container create --account-name $ACCOUNT -n documents --auth-mode login

echo "hello azure" > hello.txt
az storage blob upload --account-name $ACCOUNT -c documents -n hello.txt -f hello.txt --auth-mode login

az storage blob list --account-name $ACCOUNT -c documents --auth-mode login \
  --query "[].{Name:name, Size:properties.contentLength}" -o table

az storage blob download --account-name $ACCOUNT -c documents -n hello.txt -f copy.txt --auth-mode login
```
```text
Name       Size
---------  ------
hello.txt  12
```
**Why it matters:** `--auth-mode login` uses your Entra identity instead of the account key. You need the `Storage Blob Data Contributor` role on the account first, and being Owner is not enough.

### Example 4 — Calling Azure OpenAI without storing an API key
The note says to keep keys in Key Vault. Even better is to use no key: Entra ID issues a token and the OpenAI client sends it as the key.
```python
from azure.identity import DefaultAzureCredential, get_bearer_token_provider
from openai import OpenAI

token_provider = get_bearer_token_provider(
    DefaultAzureCredential(),
    "https://cognitiveservices.azure.com/.default",
)

client = OpenAI(
    base_url="https://YOUR-RESOURCE-NAME.openai.azure.com/openai/v1/",
    api_key=token_provider,          # a callable that returns a fresh token
)

response = client.responses.create(
    model="gpt-4.1-nano",            # your deployment name
    input="Explain a resource group in one sentence.",
)
print(response.output_text)
```
```text
A resource group is a container that holds related Azure resources so you can manage them together.
```
Install with `pip install --upgrade openai azure-identity`. Your user or managed identity needs the `Cognitive Services OpenAI User` role.

**Why it matters:** Nothing sensitive is in the file, so it is safe to commit.

### Example 5 — An AKS cluster that matches the portal's Dev/Test preset
The portal steps choose Free tier, a user node pool called `nplinux` with a `D2s_v5` size. Here is a CLI version, and the first commands you run after it.
```bash
az aks create -g myResourceGroup -n myAKSCluster -l eastus2 \
  --tier free \
  --nodepool-name nplinux --node-count 1 --node-vm-size Standard_D2s_v5 \
  --generate-ssh-keys

az aks get-credentials -g myResourceGroup -n myAKSCluster
kubectl get nodes
```
```text
NAME                                STATUS   ROLES    AGE   VERSION
aks-nplinux-12345678-vmss000000     Ready    <none>   3m    v1.29.x
```
Then run a test pod:
```bash
kubectl create deployment hello --image=mcr.microsoft.com/dotnet/samples:aspnetapp
kubectl expose deployment hello --type=LoadBalancer --port=80 --target-port=8080
kubectl get service hello --watch
```
**Why it matters:** A cluster bills for its nodes while it exists. Delete the resource group when you finish learning.

### Practice
1. How do you delete everything created in Example 1?
   **Answer:** `az group delete -n rg-sqldemo --yes --no-wait`
2. A teammate gets "AuthorizationPermissionMismatch" with `--auth-mode login` on Blob Storage although they are Owner. What is missing?
   **Answer:** Owner is a control-plane role. Assign `Storage Blob Data Contributor` (or Reader for read-only).
3. Why is the Cosmos partition key in Example 2 given twice, once at container creation and once in code?
   **Answer:** The container fixes the path (`/department/name`). Each request must supply the value for that path (`"Engineering"`) so Cosmos knows which partition to use.
<!-- examples:end -->
