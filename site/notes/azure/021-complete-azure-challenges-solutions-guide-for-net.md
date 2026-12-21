<!-- part: Failure Scenarios, Challenges & Resolutions -->
# Azure Challenges & Solutions Guide for .NET Developers — Extended Edition (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Problem, root cause and solution write-ups for Azure challenges, starting with Managed Identity 403 errors against Key Vault. Most identity failures reduce to three checks: identity enabled, correct role, correct scope.

```mermaid
flowchart TD
    E["403 from Key Vault"] --> Q1{"Managed Identity enabled?"}
    Q1 -->|"No"| F1["Enable system or user identity"]
    Q1 -->|"Yes"| Q2{"RBAC role assigned?"}
    Q2 -->|"No"| F2["Assign Key Vault Secrets User"]
    Q2 -->|"Yes"| Q3{"Correct scope and vault?"}
    Q3 -->|"No"| F3["Fix scope or vault URI"]
    Q3 -->|"Yes"| F4["Check firewall and network"]
```

### Key points
- **Symptom first** - capture the exact status code and message.
- **Enable identity** - App Service needs system-assigned or user-assigned identity turned on.
- **Role assignment** - grant Key Vault Secrets User for reads.
- **Scope** - assign on the vault, not an unrelated group.
- **Propagation** - RBAC changes can take minutes to apply.
- **Access model** - vault must use RBAC rather than legacy access policies, or match the model.
- **Vault firewall** - may block the app's network.
- **Prevention** - define identity and roles in Bicep.

### Quick example
```bash
az webapp identity assign -g rg-app -n my-app --query principalId -o tsv
az role assignment create --assignee-object-id <principalId> \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" \
  --scope $(az keyvault show -n kv-myapp --query id -o tsv)
# Azure Challenges & Solutions Guide for .NET Developers — Extended Edition (Deepseek)
```

> [!TIP]
> Always say "I would verify identity, role and scope in that order" when debugging 403 errors.
<!-- visual:end -->

Complete Azure Challenges & Solutions Guide for .NET Developers

PART 1: AZURE AUTHENTICATION & IDENTITY CHALLENGES

Challenge 1: Managed Identity Permission Issues

Problem Statement:
Your .NET Core application running on Azure App Service uses Managed Identity to access Azure Key Vault, but it's failing with "403 Forbidden" or "Authorization Failed" errors.

Root Cause Analysis:

1. Managed Identity not enabled on the App Service
2. Missing RBAC role assignments for the identity
3. Incorrect resource scope in role assignment
4. Identity not properly initialized in code

Solution Architecture:

```csharp
// Solution 1: Verify Managed Identity is enabled
// Check App Service configuration
/*
{
  "identity": {
    "type": "SystemAssigned",
    "principalId": "xxxx-xxxx-xxxx-xxxx",
    "tenantId": "yyyy-yyyy-yyyy-yyyy"
  }
}
*/

// Solution 2: Proper RBAC role assignment
// Azure CLI command to assign role
/*
az role assignment create \
    --assignee <principalId> \
    --role "Key Vault Secrets User" \
    --scope /subscriptions/<sub-id>/resourceGroups/<rg>/providers/Microsoft.KeyVault/vaults/<vault-name>
*/

// Solution 3: Code with proper error handling
public class SecureConfigurationService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger _logger;
    private readonly SecretClient _secretClient;
    private readonly bool _isManagedIdentityEnabled;

    public SecureConfigurationService(IConfiguration configuration, ILogger<SecureConfigurationService> logger)
    {
        _configuration = configuration;
        _logger = logger;
        _isManagedIdentityEnabled = false;
        
        try
        {
            // Check if running in Azure with Managed Identity
            var identityEndpoint = Environment.GetEnvironmentVariable("IDENTITY_ENDPOINT");
            var identityHeader = Environment.GetEnvironmentVariable("IDENTITY_HEADER");
            
            if (!string.IsNullOrEmpty(identityEndpoint) && !string.IsNullOrEmpty(identityHeader))
            {
                _isManagedIdentityEnabled = true;
                _logger.LogInformation("Managed Identity detected");
                
                // Initialize Secret Client with Managed Identity
                var keyVaultUrl = configuration["KeyVault:VaultUri"];
                var credential = new DefaultAzureCredential();
                _secretClient = new SecretClient(new Uri(keyVaultUrl), credential);
            }
            else
            {
                _logger.LogWarning("Managed Identity not available, using fallback");
                // Use connection string or other fallback for local development
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to initialize Managed Identity");
            throw;
        }
    }

    public async Task<string> GetSecretAsync(string secretName)
    {
        try
        {
            if (!_isManagedIdentityEnabled)
            {
                // Fallback to configuration for local development
                return _configuration[$"Secrets:{secretName}"];
            }

            var response = await _secretClient.GetSecretAsync(secretName);
            return response.Value.Value;
        }
        catch (RequestFailedException ex) when (ex.Status == 403)
        {
            _logger.LogError(ex, "Access denied to Key Vault. Check RBAC permissions for Managed Identity.");
            throw new UnauthorizedAccessException($"Access denied to secret '{secretName}'. Ensure Managed Identity has 'Key Vault Secrets User' role.", ex);
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            _logger.LogWarning($"Secret '{secretName}' not found in Key Vault");
            return null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, $"Error retrieving secret '{secretName}'");
            throw;
        }
    }
}

// Startup configuration with retry logic
public class Startup
{
    public void ConfigureServices(IServiceCollection services)
    {
        // Configure credential with retry policy
        var credentialOptions = new DefaultAzureCredentialOptions
        {
            Retry = {
                MaxRetries = 3,
                Delay = TimeSpan.FromSeconds(2),
                MaxDelay = TimeSpan.FromSeconds(30)
            }
        };
        
        var credential = new DefaultAzureCredential(credentialOptions);
        
        // Register with health check
        services.AddHealthChecks()
            .AddCheck<KeyVaultHealthCheck>("KeyVault");
    }
}

// Health check for Managed Identity
public class KeyVaultHealthCheck : IHealthCheck
{
    private readonly SecretClient _secretClient;
    private readonly ILogger<KeyVaultHealthCheck> _logger;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        try
        {
            // Test read a known secret
            await _secretClient.GetSecretAsync("HealthCheckTest", cancellationToken: cancellationToken);
            return HealthCheckResult.Healthy("Key Vault accessible with Managed Identity");
        }
        catch (RequestFailedException ex) when (ex.Status == 403)
        {
            return HealthCheckResult.Unhealthy("Managed Identity lacks permissions to Key Vault", ex);
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Failed to access Key Vault", ex);
        }
    }
}
```

Best Practices Summary:

1. Always enable Managed Identity on Azure resources
2. Assign least-privilege RBAC roles
3. Implement fallback for local development
4. Add health checks for identity-dependent services
5. Use retry policies for transient failures
6. Log identity initialization status
7. Test identity connectivity in deployment pipelines

---

Challenge 2: Token Expiration and Refresh

Problem Statement:
Your .NET microservice uses Microsoft Entra ID tokens to call downstream APIs, but frequently encounters "401 Unauthorized" errors after the token expires.

Root Cause Analysis:

1. Token not being refreshed automatically
2. Incorrect token caching strategy
3. Missing token refresh logic
4. Token acquisition failing due to scope changes

Solution Architecture:

```csharp
// Solution: Token Management Service with Automatic Refresh
public class TokenManagementService : IDisposable
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<TokenManagementService> _logger;
    private readonly IMemoryCache _cache;
    private readonly SemaphoreSlim _semaphore = new SemaphoreSlim(1, 1);
    private readonly TimeSpan _tokenExpiryBuffer = TimeSpan.FromMinutes(5);
    private readonly Dictionary<string, TokenInfo> _tokenCache = new();
    
    public TokenManagementService(IConfiguration configuration, ILogger<TokenManagementService> logger, IMemoryCache cache)
    {
        _configuration = configuration;
        _logger = logger;
        _cache = cache;
    }

    public async Task<string> GetAccessTokenAsync(string resource, string scope)
    {
        var cacheKey = $"{resource}_{scope}";
        
        // Check cache first
        if (_cache.TryGetValue(cacheKey, out TokenInfo cachedToken))
        {
            // Check if token is about to expire
            if (cachedToken.ExpiresAt > DateTime.UtcNow.Add(_tokenExpiryBuffer))
            {
                _logger.LogDebug($"Using cached token for {resource}");
                return cachedToken.AccessToken;
            }
            else
            {
                _logger.LogDebug($"Token for {resource} is expiring soon, refreshing...");
                _cache.Remove(cacheKey);
            }
        }
        
        // Acquire new token with semaphore to prevent multiple simultaneous requests
        await _semaphore.WaitAsync();
        try
        {
            // Double-check after lock
            if (_cache.TryGetValue(cacheKey, out TokenInfo newToken))
            {
                return newToken.AccessToken;
            }
            
            return await AcquireTokenAsync(resource, scope);
        }
        finally
        {
            _semaphore.Release();
        }
    }

    private async Task<string> AcquireTokenAsync(string resource, string scope)
    {
        try
        {
            _logger.LogInformation($"Acquiring new token for {resource}");
            
            // Using ConfidentialClientApplication for client credentials flow
            var app = ConfidentialClientApplicationBuilder
                .Create(_configuration["AzureAd:ClientId"])
                .WithClientSecret(_configuration["AzureAd:ClientSecret"])
                .WithAuthority(new Uri($"https://login.microsoftonline.com/{_configuration["AzureAd:TenantId"]}"))
                .Build();
            
            var scopes = new[] { scope };
            var result = await app.AcquireTokenForClient(scopes)
                .WithForceRefresh(true)
                .ExecuteAsync();
            
            // Cache token
            var tokenInfo = new TokenInfo
            {
                AccessToken = result.AccessToken,
                ExpiresAt = result.ExpiresOn.UtcDateTime
            };
            
            var cacheKey = $"{resource}_{scope}";
            _cache.Set(cacheKey, tokenInfo, tokenInfo.ExpiresAt - DateTime.UtcNow - _tokenExpiryBuffer);
            
            _logger.LogInformation($"Token acquired successfully, expires at {tokenInfo.ExpiresAt}");
            return result.AccessToken;
        }
        catch (MsalClientException ex) when (ex.ErrorCode == "client_secrets_share")
        {
            _logger.LogError(ex, "Client secret configuration error");
            throw new InvalidOperationException("Invalid client credentials configuration", ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, $"Failed to acquire token for {resource}");
            throw;
        }
    }
    
    public void Dispose()
    {
        _semaphore?.Dispose();
    }
}

// Token caching with distributed cache for multiple instances
public class DistributedTokenCache
{
    private readonly IDistributedCache _cache;
    private readonly ILogger<DistributedTokenCache> _logger;
    
    public async Task<TokenInfo> GetOrCreateTokenAsync(string cacheKey, Func<Task<TokenInfo>> tokenFactory)
    {
        var cachedData = await _cache.GetStringAsync(cacheKey);
        if (!string.IsNullOrEmpty(cachedData))
        {
            var tokenInfo = JsonSerializer.Deserialize<TokenInfo>(cachedData);
            if (tokenInfo.ExpiresAt > DateTime.UtcNow.AddMinutes(5))
            {
                return tokenInfo;
            }
        }
        
        // Acquire new token
        var newToken = await tokenFactory();
        
        var options = new DistributedCacheEntryOptions
        {
            AbsoluteExpiration = newToken.ExpiresAt - TimeSpan.FromMinutes(5)
        };
        
        await _cache.SetStringAsync(cacheKey, JsonSerializer.Serialize(newToken), options);
        
        return newToken;
    }
}

// HttpClient with automatic token refresh
public class AuthenticatedHttpClientHandler : DelegatingHandler
{
    private readonly TokenManagementService _tokenService;
    private readonly ILogger<AuthenticatedHttpClientHandler> _logger;
    private readonly string _resource;
    private readonly string _scope;
    
    public AuthenticatedHttpClientHandler(
        TokenManagementService tokenService,
        ILogger<AuthenticatedHttpClientHandler> logger,
        string resource,
        string scope) : base(new HttpClientHandler())
    {
        _tokenService = tokenService;
        _logger = logger;
        _resource = resource;
        _scope = scope;
    }
    
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        try
        {
            var token = await _tokenService.GetAccessTokenAsync(_resource, _scope);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            
            var response = await base.SendAsync(request, cancellationToken);
            
            // Handle token expiration
            if (response.StatusCode == HttpStatusCode.Unauthorized)
            {
                _logger.LogWarning("Received 401, refreshing token and retrying");
                
                // Force token refresh
                token = await _tokenService.GetAccessTokenAsync(_resource, _scope);
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                
                response = await base.SendAsync(request, cancellationToken);
            }
            
            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending authenticated request");
            throw;
        }
    }
}
```

Best Practices Summary:

1. Implement token caching with appropriate expiration
2. Use semaphore to prevent multiple simultaneous token requests
3. Add retry logic for token acquisition failures
4. Implement distributed cache for multi-instance scenarios
5. Handle 401 responses with automatic retry
6. Add token expiration buffer for safety
7. Log token acquisition events for monitoring

---

PART 2: AZURE COMPUTE CHALLENGES

Challenge 3: App Service Cold Start and Performance

Problem Statement:
Your Azure App Service .NET Core application experiences slow initial load times, especially after scaling out or after periods of inactivity.

Root Cause Analysis:

1. Application initialization takes time (JIT compilation, dependency loading)
2. Large application startup code
3. Database connection pool initialization
4. Inefficient dependency initialization
5. Missing Always On setting

Solution Architecture:

```csharp
// Solution 1: Optimize Startup Performance
public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        
        // 1. Use IHostedService for background initialization
        builder.Services.AddHostedService<StartupInitializationService>();
        
        // 2. Use Lazy initialization for expensive dependencies
        builder.Services.AddSingleton<Lazy<ExpensiveService>>(sp =>
            new Lazy<ExpensiveService>(() => new ExpensiveService()));
        
        // 3. Use pooling for database connections
        builder.Services.AddDbContextPool<AppDbContext>(options =>
            options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));
        
        // 4. Enable Response Compression
        builder.Services.AddResponseCompression(options =>
        {
            options.EnableForHttps = true;
            options.Providers.Add<GzipCompressionProvider>();
            options.Providers.Add<BrotliCompressionProvider>();
        });
        
        // 5. Configure caching
        builder.Services.AddOutputCache(options =>
        {
            options.AddBasePolicy(builder => builder.Expire(TimeSpan.FromMinutes(5)));
        });
        
        var app = builder.Build();
        
        // 6. Use response compression
        app.UseResponseCompression();
        app.UseOutputCache();
        
        // 7. Warm-up endpoints
        await WarmupApplication(app);
        
        await app.RunAsync();
    }
    
    private static async Task WarmupApplication(WebApplication app)
    {
        try
        {
            // Warm up database connection
            using var scope = app.Services.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await dbContext.Database.ExecuteSqlRawAsync("SELECT 1");
            
            // Warm up HTTP clients
            var httpClient = new HttpClient();
            await httpClient.GetAsync("https://api.example.com/warmup");
            
            app.Logger.LogInformation("Application warmup completed successfully");
        }
        catch (Exception ex)
        {
            app.Logger.LogWarning(ex, "Application warmup failed");
        }
    }
}

// Background initialization service
public class StartupInitializationService : IHostedService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<StartupInitializationService> _logger;
    
    public StartupInitializationService(IServiceProvider serviceProvider, ILogger<StartupInitializationService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }
    
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("Starting background initialization");
        
        // Initialize expensive components in background
        await Task.Run(async () =>
        {
            using var scope = _serviceProvider.CreateScope();
            
            try
            {
                // Load configuration
                var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
                
                // Initialize database
                var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                await dbContext.Database.EnsureCreatedAsync(cancellationToken);
                
                // Preload cache
                var cache = scope.ServiceProvider.GetRequiredService<IDistributedCache>();
                await cache.GetStringAsync("warmup", cancellationToken);
                
                _logger.LogInformation("Background initialization completed");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Background initialization failed");
            }
        }, cancellationToken);
    }
    
    public Task StopAsync(CancellationToken cancellationToken)
    {
        return Task.CompletedTask;
    }
}

// Lazy initialization pattern
public class LazyServiceWrapper<T> where T : class
{
    private readonly Lazy<T> _lazyInstance;
    
    public LazyServiceWrapper(Func<T> factory)
    {
        _lazyInstance = new Lazy<T>(factory);
    }
    
    public T Value => _lazyInstance.Value;
}

// Startup with health checks
public class CustomHealthCheck : IHealthCheck
{
    private readonly TimeSpan _startupTime;
    private DateTime _startupTimestamp;
    
    public CustomHealthCheck()
    {
        _startupTimestamp = DateTime.UtcNow;
        _startupTime = TimeSpan.Zero;
    }
    
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        var uptime = DateTime.UtcNow - _startupTimestamp;
        
        if (uptime < TimeSpan.FromSeconds(30))
        {
            return Task.FromResult(HealthCheckResult.Degraded("Application is warming up"));
        }
        
        return Task.FromResult(HealthCheckResult.Healthy("Application is ready"));
    }
}
```

Azure Configuration:

```json
// App Service Configuration Settings
{
  "properties": {
    "siteConfig": {
      "alwaysOn": true,                    // Keep application loaded
      "appCommandLine": "dotnet MyApp.dll",
      "http20Enabled": true,               // HTTP/2 support
      "minTlsVersion": "1.2",
      "webSocketsEnabled": true,
      "linuxFxVersion": "DOTNETCORE|8.0",
      "use32BitWorkerProcess": false,
      "ftpsState": "Disabled",
      "remoteDebuggingEnabled": false,
      "httpLoggingEnabled": true,
      "detailedErrorLoggingEnabled": true,
      "logsDirectorySizeLimit": 50
    }
  }
}
```

Best Practices Summary:

1. Enable Always On for production slots
2. Implement background initialization
3. Use Lazy initialization for expensive services
4. Implement connection pooling
5. Use response compression and caching
6. Add warmup endpoints
7. Configure health checks for readiness
8. Use deployment slots for zero-downtime deployments

---

Challenge 4: Container App Scaling and Resource Management

Problem Statement:
Your microservices running on Azure Container Apps are not scaling as expected, causing performance issues during peak loads.

Root Cause Analysis:

1. Incorrect KEDA scaler configuration
2. Insufficient CPU/memory limits
3. Missing HTTP scaling rules
4. Cold start delays with scale-to-zero
5. No custom metrics configuration

Solution Architecture:

```yaml
# Azure Challenges & Solutions Guide for .NET Developers — Extended Edition (Deepseek)
apiVersion: app.containers.azure.com/v1alpha1
kind: ContainerApp
metadata:
  name: order-processor
  namespace: default
spec:
  template:
    containers:
    - name: processor
      image: myregistry.azurecr.io/order-processor:latest
      resources:
        cpu: 1.0          # Minimum CPU for consistent performance
        memory: 2Gi       # Sufficient memory for .NET applications
      env:
      - name: DOTNET_GCHeapHardLimit
        value: "1073741824"  # 1GB heap limit
      - name: DOTNET_SYSTEM_NET_HTTP_USESOCKETSHTTPHANDLER
        value: "true"
      - name: ASPNETCORE_ENVIRONMENT
        value: "Production"
      probes:
        livenessProbe:
          httpGet:
            path: /health/live
            port: 8080
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 8080
          initialDelaySeconds: 5
          periodSeconds: 5
  scale:
    minReplicas: 1        # Minimum 1 replica to reduce cold starts
    maxReplicas: 20       # Scale up to 20 instances
    rules:
    - name: queue-scaler
      custom:
        type: azure-servicebus
        metadata:
          queueName: orders-queue
          namespace: mynamespace.servicebus.windows.net
          messageCount: "true"
        authentication:
        - secretRef: servicebus-connection
    - name: http-scaler
      custom:
        type: http
        metadata:
          concurrentRequests: "100"  # Scale when >100 concurrent requests
    - name: cpu-scaler
      custom:
        type: cpu
        metadata:
          threshold: "70"  # Scale when CPU > 70%
          type: Utilization
    - name: memory-scaler
      custom:
        type: memory
        metadata:
          threshold: "85"  # Scale when memory > 85%
          type: Utilization
```

C# Scaling Optimization:

```csharp
// Program.cs - Optimize for Container Apps
public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        
        // 1. Configure for container environment
        builder.Configuration.AddEnvironmentVariables();
        
        // 2. Optimize for container resource limits
        builder.WebHost.ConfigureKestrel(options =>
        {
            options.Limits.MaxConcurrentConnections = 1000;
            options.Limits.MaxConcurrentUpgradedConnections = 500;
            options.Limits.KeepAliveTimeout = TimeSpan.FromMinutes(2);
        });
        
        // 3. Configure connection pooling for database
        builder.Services.AddDbContextPool<AppDbContext>(options =>
        {
            options.UseSqlServer(
                builder.Configuration.GetConnectionString("DefaultConnection"),
                sqlOptions =>
                {
                    sqlOptions.MaxBatchSize(100);
                    sqlOptions.CommandTimeout(30);
                    sqlOptions.EnableRetryOnFailure(5);
                });
        });
        
        // 4. Configure HttpClient with best practices
        builder.Services.AddHttpClient("ExternalApi")
            .ConfigurePrimaryHttpMessageHandler(() =>
            {
                var handler = new SocketsHttpHandler
                {
                    PooledConnectionLifetime = TimeSpan.FromMinutes(5),
                    PooledConnectionIdleTimeout = TimeSpan.FromMinutes(2),
                    MaxConnectionsPerServer = 50,
                    EnableMultipleHttp2Connections = true
                };
                return handler;
            });
        
        // 5. Configure Serilog for structured logging
        builder.Services.AddSerilog((services, cfg) =>
        {
            cfg.ReadFrom.Configuration(builder.Configuration)
                .Enrich.FromLogContext()
                .Enrich.WithMachineName()
                .Enrich.WithThreadId()
                .Enrich.WithProperty("Environment", builder.Environment.EnvironmentName)
                .WriteTo.Console(new CompactJsonFormatter());
        });
        
        // 6. Add metrics for scaling decisions
        builder.Services.AddMetrics()
            .ConfigureMetrics(options =>
            {
                options.AddGlobalTag("Application", "OrderProcessor");
                options.GlobalTags.Add("Version", Assembly.GetEntryAssembly().GetName().Version.ToString());
            });
        
        // 7. Configure health checks
        builder.Services.AddHealthChecks()
            .AddDbContextCheck<AppDbContext>("Database")
            .AddAzureServiceBusQueue("orders-queue")
            .AddCheck<StartupHealthCheck>("Startup")
            .AddCheck<CustomMetricHealthCheck>("Custom Metrics");
        
        var app = builder.Build();
        
        // 8. Use health checks for Container Apps
        app.MapHealthChecks("/health/live", new HealthCheckOptions
        {
            Predicate = _ => false  // Only check liveness
        });
        
        app.MapHealthChecks("/health/ready", new HealthCheckOptions
        {
            Predicate = _ => true   // Check all for readiness
        });
        
        // 9. Use metrics for scaling
        app.UseMetricServer();
        app.UseHealthChecks("/metrics");
        
        // 10. Implement graceful shutdown
        app.Lifetime.ApplicationStopping.Register(() =>
        {
            // Cleanup resources
            app.Logger.LogInformation("Application stopping gracefully");
        });
        
        await app.RunAsync();
    }
}

// Startup health check
public class StartupHealthCheck : IHealthCheck
{
    private readonly ILogger<StartupHealthCheck> _logger;
    private readonly TimeSpan _startupThreshold = TimeSpan.FromSeconds(30);
    private readonly DateTime _startupTime;
    
    public StartupHealthCheck(ILogger<StartupHealthCheck> logger)
    {
        _logger = logger;
        _startupTime = DateTime.UtcNow;
    }
    
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        var uptime = DateTime.UtcNow - _startupTime;
        
        if (uptime < _startupThreshold)
        {
            _logger.LogInformation("Application warming up, {Uptime} elapsed", uptime);
            return Task.FromResult(HealthCheckResult.Degraded("Application starting..."));
        }
        
        return Task.FromResult(HealthCheckResult.Healthy("Application is running"));
    }
}

// Custom metric health check
public class CustomMetricHealthCheck : IHealthCheck
{
    private readonly ILogger<CustomMetricHealthCheck> _logger;
    private readonly IMetricRegistry _metrics;
    
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        try
        {
            // Check database connection pool size
            var poolSize = await GetDatabasePoolSize();
            
            // Check if we're overloading
            if (poolSize > 100)
            {
                return HealthCheckResult.Degraded($"High connection pool size: {poolSize}");
            }
            
            // Check memory usage
            var memoryUsed = GC.GetTotalMemory(false);
            var memoryLimit = GetMemoryLimit();
            
            if (memoryUsed > memoryLimit * 0.9)
            {
                return HealthCheckResult.Degraded($"Memory usage high: {memoryUsed / (1024 * 1024)} MB");
            }
            
            return HealthCheckResult.Healthy();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Health check failed");
            return HealthCheckResult.Unhealthy("Health check failed", ex);
        }
    }
}
```

Best Practices Summary:

1. Configure minimum replicas to reduce cold starts
2. Set appropriate CPU/memory limits
3. Implement multiple scaling rules (HTTP, queue, CPU, memory)
4. Use KEDA scalers with proper authentication
5. Implement health checks for Container Apps
6. Configure connection pooling for databases
7. Use metrics for scaling decisions
8. Implement graceful shutdown
9. Use structured logging with JSON format
10. Configure Kestrel for optimal performance

---

PART 3: AZURE DATA SERVICES CHALLENGES

Challenge 5: SQL Database Performance and Connection Management

Problem Statement:
Your .NET application using Azure SQL Database experiences connection pool exhaustion, slow queries, and throttling during peak loads.

Root Cause Analysis:

1. Connection pool size too small
2. Missing connection pooling settings
3. Inefficient queries causing high DTU usage
4. Missing indexes
5. Transaction blocking and deadlocks
6. Parameter sniffing issues

Solution Architecture:

```csharp
// Solution: Optimize Database Connection Management
public class DatabaseConfigurationService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<DatabaseConfigurationService> _logger;
    
    public void ConfigureDatabase(IServiceCollection services)
    {
        // 1. Configure connection pool with proper settings
        services.AddDbContextPool<AppDbContext>((serviceProvider, options) =>
        {
            var connectionString = _configuration.GetConnectionString("DefaultConnection");
            
            // Add retry logic for transient failures
            options.UseSqlServer(connectionString, sqlOptions =>
            {
                // Connection pooling settings
                sqlOptions.MinPoolSize = 10;    // Minimum connections to keep warm
                sqlOptions.MaxPoolSize = 100;    // Maximum connections in pool
                sqlOptions.PoolIdleTimeout = 30; // Idle timeout in seconds
                
                // Retry settings
                sqlOptions.EnableRetryOnFailure(
                    maxRetryCount: 5,
                    maxRetryDelay: TimeSpan.FromSeconds(30),
                    errorNumbersToAdd: new[] { 4060, 40197, 40501, 40613, 49918, 49919, 49920, 11001 }
                );
                
                // Command timeout
                sqlOptions.CommandTimeout(60);
                
                // Max batch size
                sqlOptions.MaxBatchSize(100);
                
                // Use query compression
                sqlOptions.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
            });
            
            // Log SQL queries (only in development)
            if (_configuration["ASPNETCORE_ENVIRONMENT"] == "Development")
            {
                options.LogTo(Console.WriteLine, LogLevel.Information)
                    .EnableSensitiveDataLogging()
                    .EnableDetailedErrors();
            }
        });
        
        // 2. Register repository with caching
        services.AddScoped<IOrderRepository, CachedOrderRepository>();
        services.AddScoped<IProductRepository, ProductRepository>();
        
        // 3. Add database health checks
        services.AddHealthChecks()
            .AddDbContextCheck<AppDbContext>("Database",
                customTestQuery: async (db, cancellationToken) =>
                {
                    try
                    {
                        var result = await db.Database.ExecuteSqlRawAsync("SELECT 1", cancellationToken);
                        return result == 1;
                    }
                    catch
                    {
                        return false;
                    }
                });
    }
}

// Optimized Repository with Query Optimization
public class OptimizedOrderRepository : IOrderRepository
{
    private readonly AppDbContext _context;
    private readonly ILogger<OptimizedOrderRepository> _logger;
    private readonly IMemoryCache _cache;
    
    public OptimizedOrderRepository(AppDbContext context, ILogger<OptimizedOrderRepository> logger, IMemoryCache cache)
    {
        _context = context;
        _logger = logger;
        _cache = cache;
    }
    
    // 1. Use projection to reduce data transfer
    public async Task<IEnumerable<OrderSummaryDto>> GetOrderSummariesAsync(DateTime startDate, DateTime endDate)
    {
        return await _context.Orders
            .Where(o => o.OrderDate >= startDate && o.OrderDate <= endDate)
            .Select(o => new OrderSummaryDto
            {
                Id = o.Id,
                CustomerName = o.Customer.Name,
                OrderDate = o.OrderDate,
                Total = o.Items.Sum(i => i.Quantity * i.UnitPrice),
                Status = o.Status,
                ItemCount = o.Items.Count
            })
            .AsNoTracking() // No need to track changes for read-only queries
            .ToListAsync();
    }
    
    // 2. Use pagination to limit result sets
    public async Task<PagedResult<Order>> GetPagedOrdersAsync(int page, int pageSize, string filter)
    {
        var query = _context.Orders
            .Include(o => o.Customer)
            .Include(o => o.Items)
            .AsNoTracking();
        
        if (!string.IsNullOrEmpty(filter))
        {
            query = query.Where(o => o.Customer.Name.Contains(filter) || o.Id.ToString().Contains(filter));
        }
        
        var totalItems = await query.CountAsync();
        var items = await query
            .OrderByDescending(o => o.OrderDate)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();
        
        return new PagedResult<Order>
        {
            Items = items,
            TotalItems = totalItems,
            Page = page,
            PageSize = pageSize,
            TotalPages = (int)Math.Ceiling(totalItems / (double)pageSize)
        };
    }
    
    // 3. Use raw SQL for complex queries
    public async Task<IEnumerable<MonthlySalesDto>> GetMonthlySalesAsync(int year)
    {
        var sql = @"
            SELECT 
                MONTH(OrderDate) as Month,
                SUM(Total) as TotalSales,
                COUNT(Id) as OrderCount
            FROM Orders
            WHERE YEAR(OrderDate) = @Year AND Status IN ('Completed', 'Shipped')
            GROUP BY MONTH(OrderDate)
            ORDER BY Month";
        
        return await _context.Database
            .SqlQueryRaw<MonthlySalesDto>(sql, new SqlParameter("@Year", year))
            .ToListAsync();
    }
    
    // 4. Implement batch processing
    public async Task UpdateOrderStatusesAsync(IEnumerable<int> orderIds, OrderStatus newStatus)
    {
        // Use EF Core batch updates (available in EF Core 7+)
        await _context.Orders
            .Where(o => orderIds.Contains(o.Id))
            .ExecuteUpdateAsync(updates => 
                updates.SetProperty(o => o.Status, newStatus)
                       .SetProperty(o => o.UpdatedAt, DateTime.UtcNow));
    }
}

// Caching repository to reduce database load
public class CachedOrderRepository : IOrderRepository
{
    private readonly IOrderRepository _decorated;
    private readonly IMemoryCache _cache;
    private readonly ILogger<CachedOrderRepository> _logger;
    private readonly TimeSpan _cacheDuration = TimeSpan.FromMinutes(5);
    
    public async Task<Order> GetByIdAsync(int id)
    {
        var cacheKey = $"order_{id}";
        
        if (_cache.TryGetValue(cacheKey, out Order cachedOrder))
        {
            _logger.LogDebug($"Cache hit for order {id}");
            return cachedOrder;
        }
        
        _logger.LogDebug($"Cache miss for order {id}");
        var order = await _decorated.GetByIdAsync(id);
        
        if (order != null)
        {
            _cache.Set(cacheKey, order, _cacheDuration);
        }
        
        return order;
    }
}
```

Database Optimization SQL Scripts:

```sql
-- 1. Create optimal indexes
CREATE NONCLUSTERED INDEX IX_Orders_CustomerId_OrderDate 
ON Orders (CustomerId, OrderDate DESC) 
INCLUDE (Status, Total);

CREATE NONCLUSTERED INDEX IX_Orders_Status_OrderDate 
ON Orders (Status, OrderDate DESC);

-- 2. Use partitioned views for large tables
CREATE VIEW Orders_2023
AS
SELECT * FROM Orders
WHERE YEAR(OrderDate) = 2023;

-- 3. Implement indexed views for aggregates
CREATE VIEW vw_OrderSummary
WITH SCHEMABINDING
AS
SELECT 
    CustomerId,
    COUNT_BIG(*) as OrderCount,
    SUM(Total) as TotalSales
FROM dbo.Orders
WHERE Status = 'Completed'
GROUP BY CustomerId;

CREATE UNIQUE CLUSTERED INDEX IX_OrderSummary_CustomerId 
ON vw_OrderSummary (CustomerId);
```

Best Practices Summary:

1. Configure connection pool with appropriate size
2. Use connection pooling with retry logic
3. Implement query optimization (projection, pagination)
4. Create proper indexes
5. Use caching to reduce database load
6. Implement batch operations
7. Use read-only queries with AsNoTracking()
8. Monitor and log slow queries
9. Use partitioned tables for large datasets
10. Implement database health checks

---

Challenge 6: Cosmos DB RU Consumption and Partitioning

Problem Statement:
Your Cosmos DB application is experiencing high Request Unit (RU) consumption, frequent throttling, and poor performance on cross-partition queries.

Root Cause Analysis:

1. Poor partition key selection
2. Cross-partition queries
3. Large document sizes
4. Inefficient indexing
5. High RU pricing

Solution Architecture:

```csharp
// Solution: Optimized Cosmos DB Implementation
public class CosmosOptimizationService
{
    private readonly Container _container;
    private readonly ILogger<CosmosOptimizationService> _logger;
    
    // 1. Define optimal partition key strategy
    public class OrderDocument
    {
        // Partition key should be CustomerId for consistent access patterns
        [JsonProperty("id")]
        public string Id { get; set; }
        
        [JsonProperty("customerId")]
        public string CustomerId { get; set; } // Partition key
        
        [JsonProperty("orderDate")]
        public DateTime OrderDate { get; set; }
        
        [JsonProperty("items")]
        public List<OrderItem> Items { get; set; }
        
        [JsonProperty("status")]
        public string Status { get; set; }
        
        [JsonProperty("total")]
        public decimal Total { get; set; }
        
        [JsonProperty("_etag")]
        public string ETag { get; set; }
    }
    
    // 2. Implement optimal partition-aware queries
    public async Task<OrderDocument> GetOrderByIdAsync(string orderId, string customerId)
    {
        try
        {
            // Point read - most efficient operation
            var response = await _container.ReadItemAsync<OrderDocument>(
                orderId,
                new PartitionKey(customerId));
            
            return response.Resource;
        }
        catch (CosmosException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
        {
            _logger.LogWarning($"Order {orderId} not found");
            return null;
        }
    }
    
    // 3. Optimize query performance
    public async Task<IEnumerable<OrderDocument>> GetOrdersByCustomerAsync(string customerId, int limit = 100)
    {
        // Use partition key in query
        var queryDefinition = new QueryDefinition(
            "SELECT * FROM c WHERE c.customerId = @customerId ORDER BY c.orderDate DESC")
            .WithParameter("@customerId", customerId);
        
        var queryOptions = new QueryRequestOptions
        {
            PartitionKey = new PartitionKey(customerId), // Important for performance
            MaxItemCount = limit,
            MaxBufferedItemCount = limit * 2,
            ConsistencyLevel = ConsistencyLevel.Session
        };
        
        var iterator = _container.GetItemQueryIterator<OrderDocument>(queryDefinition, requestOptions: queryOptions);
        var results = new List<OrderDocument>();
        
        while (iterator.HasMoreResults && results.Count < limit)
        {
            var response = await iterator.ReadNextAsync();
            results.AddRange(response);
        }
        
        return results;
    }
    
    // 4. Implement change feed for real-time processing
    public async Task MonitorChangeFeedAsync(string leaseContainerName, Func<IReadOnlyList<OrderDocument>, Task> processor)
    {
        var leaseContainer = _container.Database.GetContainer(leaseContainerName);
        await leaseContainer.CreateIfNotExistsAsync();
        
        var builder = _container.GetChangeFeedProcessorBuilder<OrderDocument>(
            "order-processor",
            processor);
        
        var processorInstance = builder
            .WithInstanceName("instance1")
            .WithLeaseContainer(leaseContainer)
            .Build();
        
        await processorInstance.StartAsync();
    }
}

// 5. Document partitioning strategy
public class PartitioningStrategy
{
    // Use composite partitions for large data sets
    public string GetPartitionKey(DateTime orderDate)
    {
        // Partition by year/month for time-series data
        return $"orders_{orderDate.Year:D4}_{orderDate.Month:D2}";
    }
    
    // Implement synthetic partition keys
    public class SyntheticPartitionKeyStrategy
    {
        public string GetSyntheticKey(string customerId, DateTime orderDate)
        {
            // Use hash-based distribution
            var hash = Math.Abs(customerId.GetHashCode()) % 100;
            return $"{hash}_{customerId}";
        }
    }
}

// 6. RU consumption optimization
public class RuOptimizer
{
    private readonly CosmosClient _client;
    private readonly ILogger<RuOptimizer> _logger;
    
    public async Task<T> ExecuteWithRetryAsync<T>(Func<Task<T>> operation, int maxRetries = 3)
    {
        var retries = 0;
        
        while (retries < maxRetries)
        {
            try
            {
                return await operation();
            }
            catch (CosmosException ex) when (ex.StatusCode == HttpStatusCode.TooManyRequests)
            {
                retries++;
                var delay = ex.RetryAfter ?? TimeSpan.FromSeconds(Math.Pow(2, retries));
                _logger.LogWarning($"RU limit exceeded, retrying in {delay.TotalMilliseconds}ms");
                await Task.Delay(delay);
            }
        }
        
        throw new Exception("Max retries exceeded");
    }
    
    public async Task BulkInsertAsync<T>(IEnumerable<T> items, string containerName, int batchSize = 100)
    {
        var container = _client.GetContainer("database", containerName);
        var batch = new List<T>();
        
        foreach (var item in items)
        {
            batch.Add(item);
            
            if (batch.Count >= batchSize)
            {
                await BulkExecuteAsync(container, batch);
                batch.Clear();
            }
        }
        
        if (batch.Any())
        {
            await BulkExecuteAsync(container, batch);
        }
    }
    
    private async Task BulkExecuteAsync<T>(Container container, List<T> items)
    {
        // Use transactional batch for same partition
        var partitionKey = new PartitionKey(items.First().GetType().GetProperty("PartitionKey")?.GetValue(items.First())?.ToString());
        var batch = container.CreateTransactionalBatch(partitionKey);
        
        foreach (var item in items)
        {
            batch.CreateItem(item);
        }
        
        await batch.ExecuteAsync();
    }
}
```

Cosmos DB Configuration:

```json
{
  "CosmosDb": {
    "Endpoint": "https://mycosmos.documents.azure.com:443/",
    "DatabaseName": "OrderDB",
    "ContainerName": "Orders",
    "Throughput": 1000,
    "ConsistencyLevel": "Session",
    "IndexingPolicy": {
      "Automatic": true,
      "IndexingMode": "Consistent",
      "IncludedPaths": [
        {
          "Path": "/*"
        }
      ],
      "ExcludedPaths": [
        {
          "Path": "/_etag/?"
        },
        {
          "Path": "/_ts/?"
        },
        {
          "Path": "/items/Description/*"
        }
      ]
    },
    "PartitionKeyPath": "/customerId"
  }
}
```

Best Practices Summary:

1. Choose correct partition key based on query patterns
2. Use point reads for single document access
3. Implement partition-aware queries
4. Use change feed for event-driven processing
5. Implement RU consumption monitoring
6. Use transactional batches for bulk operations
7. Implement retry logic for throttling
8. Use composite partition keys for time-series data
9. Optimize indexing policy
10. Use synthetic partition keys for distribution

---

PART 4: AZURE MESSAGING CHALLENGES

Challenge 7: Service Bus Message Ordering and Duplicates

Problem Statement:
Your .NET application using Azure Service Bus is processing messages out of order and experiencing duplicate processing, causing business logic errors.

Root Cause Analysis:

1. Lack of session support for ordered processing
2. Duplicate message delivery (at-least-once semantics)
3. No idempotency implementation
4. Concurrent processing without lock
5. Message expiration and dead-lettering

Solution Architecture:

```csharp
// Solution 1: Use Sessions for Ordered Processing
public class SessionBasedProcessor
{
    private readonly ServiceBusClient _client;
    private readonly ILogger<SessionBasedProcessor> _logger;
    private readonly IInboxService _inboxService;
    
    public async Task ProcessMessagesWithSessionsAsync()
    {
        var sessionProcessor = _client.CreateSessionProcessor(
            "orders-queue",
            new ServiceBusSessionProcessorOptions
            {
                MaxConcurrentSessions = 5,
                MaxConcurrentCallsPerSession = 1, // Critical for ordering
                AutoCompleteMessages = false,
                SessionIdleTimeout = TimeSpan.FromSeconds(30)
            });
        
        sessionProcessor.ProcessMessageAsync += async args =>
        {
            try
            {
                // Process message with session guarantee
                await ProcessOrderedMessage(args.Message);
                
                // Complete only after processing
                await args.CompleteMessageAsync(args.Message);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing session message");
                await args.AbandonMessageAsync(args.Message);
            }
        };
        
        sessionProcessor.ProcessErrorAsync += args =>
        {
            _logger.LogError(args.Exception, "Session processor error");
            return Task.CompletedTask;
        };
        
        await sessionProcessor.StartProcessingAsync();
    }
    
    private async Task ProcessOrderedMessage(ServiceBusReceivedMessage message)
    {
        // Session ID ensures messages from same session are processed in order
        var sessionId = message.SessionId;
        var orderData = JsonSerializer.Deserialize<OrderEvent>(message.Body);
        
        _logger.LogInformation($"Processing order {orderData.OrderId} from session {sessionId}");
        
        // Stateful processing within session
        var sessionState = await GetSessionState(sessionId);
        sessionState.LastProcessedOrderId = orderData.OrderId;
        sessionState.ProcessedCount++;
        
        await UpdateSessionState(sessionId, sessionState);
    }
}

// Solution 2: Idempotent Processing with Inbox Pattern
public class InboxService : IInboxService
{
    private readonly IDistributedCache _cache;
    private readonly ILogger<InboxService> _logger;
    
    public async Task<bool> IsMessageProcessedAsync(string messageId, TimeSpan deduplicationWindow)
    {
        var cacheKey = $"processed_{messageId}";
        var existing = await _cache.GetStringAsync(cacheKey);
        
        if (!string.IsNullOrEmpty(existing))
        {
            _logger.LogWarning($"Duplicate message detected: {messageId}");
            return true;
        }
        
        // Store processed message ID
        await _cache.SetStringAsync(
            cacheKey, 
            "processed", 
            new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = deduplicationWindow
            });
        
        return false;
    }
}

// Solution 3: Transactional Outbox Pattern
public class ReliableMessageService
{
    private readonly AppDbContext _dbContext;
    private readonly ServiceBusSender _sender;
    private readonly ILogger<ReliableMessageService> _logger;
    
    public async Task CreateOrderWithMessageAsync(Order order)
    {
        using var transaction = await _dbContext.Database.BeginTransactionAsync();
        
        try
        {
            // 1. Save order to database
            _dbContext.Orders.Add(order);
            await _dbContext.SaveChangesAsync();
            
            // 2. Add message to outbox table
            var outboxMessage = new OutboxMessage
            {
                Id = Guid.NewGuid(),
                Type = "OrderCreated",
                Data = JsonSerializer.Serialize(order),
                CreatedAt = DateTime.UtcNow,
                Processed = false
            };
            
            _dbContext.OutboxMessages.Add(outboxMessage);
            await _dbContext.SaveChangesAsync();
            
            await transaction.CommitAsync();
            
            _logger.LogInformation($"Order {order.Id} created with outbox message");
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
    
    // Background service to process outbox
    public class OutboxProcessor : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ServiceBusSender _sender;
        private readonly ILogger<OutboxProcessor> _logger;
        
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                using var scope = _scopeFactory.CreateScope();
                var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                
                var pendingMessages = await dbContext.OutboxMessages
                    .Where(m => !m.Processed && m.CreatedAt < DateTime.UtcNow.AddMinutes(-1)) // Delay for transaction commit
                    .OrderBy(m => m.CreatedAt)
                    .Take(100)
                    .ToListAsync(stoppingToken);
                
                foreach (var message in pendingMessages)
                {
                    try
                    {
                        var serviceBusMessage = new ServiceBusMessage(message.Data)
                        {
                            Subject = message.Type,
                            MessageId = message.Id.ToString(),
                            CorrelationId = message.Id.ToString()
                        };
                        
                        await _sender.SendMessageAsync(serviceBusMessage, stoppingToken);
                        
                        message.Processed = true;
                        message.ProcessedAt = DateTime.UtcNow;
                        
                        await dbContext.SaveChangesAsync(stoppingToken);
                        
                        _logger.LogInformation($"Published outbox message {message.Id}");
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, $"Failed to publish outbox message {message.Id}");
                    }
                }
                
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}

// Solution 4: Duplicate Detection with Service Bus
public class DuplicateDetectionProcessor
{
    private readonly ServiceBusClient _client;
    private readonly ILogger<DuplicateDetectionProcessor> _logger;
    
    public async Task SendWithDuplicateDetectionAsync(OrderEvent orderEvent)
    {
        var sender = _client.CreateSender("orders-queue");
        
        var message = new ServiceBusMessage(JsonSerializer.Serialize(orderEvent))
        {
            MessageId = $"order_{orderEvent.OrderId}_{orderEvent.Timestamp.Ticks}",
            CorrelationId = orderEvent.OrderId.ToString(),
            Subject = "OrderPlaced",
            ApplicationProperties =
            {
                ["OrderId"] = orderEvent.OrderId,
                ["Timestamp"] = orderEvent.Timestamp
            }
        };
        
        // Service Bus duplicate detection uses MessageId to identify duplicates
        await sender.SendMessageAsync(message);
    }
    
    public async Task ProcessWithIdempotencyAsync(ServiceBusReceivedMessage message)
    {
        var messageId = message.MessageId;
        var orderId = message.ApplicationProperties["OrderId"].ToString();
        
        // Store processed messages in cache
        if (await IsMessageProcessed(messageId))
        {
            _logger.LogWarning($"Duplicate message ignored: {messageId}");
            await message.CompleteMessageAsync();
            return;
        }
        
        // Process message
        await ProcessOrder(message);
        
        // Mark as processed
        await MarkMessageProcessed(messageId);
        
        await message.CompleteMessageAsync();
    }
}
```

Service Bus Configuration:

```json
{
  "ServiceBus": {
    "ConnectionString": "Endpoint=sb://mynamespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=...",
    "QueueName": "orders-queue",
    "TopicName": "order-events",
    "SubscriptionName": "processor-subscription",
    "SessionIdleTimeout": "00:00:30",
    "MaxDeliveryCount": 5,
    "LockDuration": "00:05:00",
    "DuplicateDetectionHistoryTimeWindow": "00:10:00"
  }
}
```

Best Practices Summary:

1. Use sessions for ordered message processing
2. Implement idempotency with inbox pattern
3. Use transactional outbox for reliable publishing
4. Configure duplicate detection in Service Bus
5. Implement dead-letter queue monitoring
6. Use correlation IDs for tracing
7. Implement retry policies with exponential backoff
8. Monitor message delivery counts
9. Implement poison message handling
10. Use message locks and auto-complete appropriately

---

Challenge 8: Event Hubs Consumer Lag and Checkpointing

Problem Statement:
Your Event Hubs consumer is falling behind, causing processing lag, and restarting from the beginning when the application restarts.

Root Cause Analysis:

1. Missing or incorrect checkpointing
2. Slow event processing
3. Insufficient consumer instances
4. No partition management
5. Inefficient event handling

Solution Architecture:

```csharp
// Solution: Optimized Event Hubs Consumer with Checkpointing
public class EventHubConsumerService : BackgroundService
{
    private readonly EventProcessorClient _processorClient;
    private readonly ILogger<EventHubConsumerService> _logger;
    private readonly IEventProcessor<TelemetryEvent> _eventProcessor;
    private readonly IPartitionManager _partitionManager;
    
    public EventHubConsumerService(
        EventHubConfiguration config,
        ILogger<EventHubConsumerService> logger,
        IEventProcessor<TelemetryEvent> eventProcessor,
        IPartitionManager partitionManager)
    {
        _logger = logger;
        _eventProcessor = eventProcessor;
        _partitionManager = partitionManager;
        
        var blobClient = new BlobContainerClient(config.StorageConnectionString, config.CheckpointContainerName);
        blobClient.CreateIfNotExists();
        
        var processorOptions = new EventProcessorClientOptions
        {
            CacheEventCount = 100,
            PrefetchCount = 300,
            PrefetchSizeInBytes = 1024 * 1024, // 1 MB
            MaximumWaitTime = TimeSpan.FromSeconds(2),
            LoadBalancingStrategy = LoadBalancingStrategy.Greedy
        };
        
        _processorClient = new EventProcessorClient(
            blobClient,
            config.ConsumerGroup,
            config.EventHubConnectionString,
            config.EventHubName,
            processorOptions);
    }
    
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _processorClient.ProcessEventAsync += ProcessEventAsync;
        _processorClient.ProcessErrorAsync += ProcessErrorAsync;
        
        await _processorClient.StartProcessingAsync(stoppingToken);
        
        _logger.LogInformation("Event Hub processor started");
        
        // Keep the service running
        await Task.Delay(Timeout.Infinite, stoppingToken);
    }
    
    private async Task ProcessEventAsync(ProcessEventArgs args)
    {
        var partitionId = args.Partition.PartitionId;
        var sequenceNumber = args.Data.SequenceNumber;
        var offset = args.Data.Offset;
        
        try
        {
            // 1. Deserialize event
            var telemetryEvent = JsonSerializer.Deserialize<TelemetryEvent>(args.Data.Body.Span);
            
            // 2. Process event with partition management
            await _eventProcessor.ProcessEventAsync(telemetryEvent, partitionId, cancellationToken);
            
            // 3. Update checkpoint
            await args.UpdateCheckpointAsync();
            
            _logger.LogDebug($"Processed event from partition {partitionId}, sequence {sequenceNumber}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, $"Error processing event from partition {partitionId}");
            
            // Handle without checkpointing (will retry)
            throw;
        }
    }
    
    private async Task ProcessErrorAsync(ProcessErrorEventArgs args)
    {
        _logger.LogError(args.Exception, $"Event Hub error: {args.Operation}");
        
        // Check for partition ownership changes
        if (args.Operation == "PartitionManager" || args.Operation == "LoadBalancing")
        {
            await _partitionManager.HandlePartitionRebalanceAsync(args.PartitionId);
        }
    }
}

// Partition management for balanced processing
public interface IPartitionManager
{
    Task HandlePartitionRebalanceAsync(string partitionId);
    Task<PartitionState> GetPartitionStateAsync(string partitionId);
}

public class PartitionManager : IPartitionManager
{
    private readonly IDistributedCache _cache;
    private readonly ILogger<PartitionManager> _logger;
    private readonly Dictionary<string, PartitionState> _partitionStates = new();
    private readonly SemaphoreSlim _lock = new SemaphoreSlim(1, 1);
    
    public async Task<PartitionState> GetPartitionStateAsync(string partitionId)
    {
        await _lock.WaitAsync();
        try
        {
            if (!_partitionStates.ContainsKey(partitionId))
            {
                var state = await LoadPartitionStateAsync(partitionId);
                _partitionStates[partitionId] = state;
            }
            
            return _partitionStates[partitionId];
        }
        finally
        {
            _lock.Release();
        }
    }
    
    public async Task HandlePartitionRebalanceAsync(string partitionId)
    {
        _logger.LogWarning($"Partition rebalance detected for {partitionId}");
        
        // Save current state before losing partition
        if (_partitionStates.ContainsKey(partitionId))
        {
            await SavePartitionStateAsync(partitionId, _partitionStates[partitionId]);
            _partitionStates.Remove(partitionId);
        }
    }
}

// Event batching for improved throughput
public class BatchedEventProcessor : IEventProcessor<TelemetryEvent>
{
    private readonly IBatchAggregator _batchAggregator;
    private readonly ILogger<BatchedEventProcessor> _logger;
    private readonly TimeSpan _batchWindow = TimeSpan.FromSeconds(5);
    private readonly int _maxBatchSize = 1000;
    
    public async Task ProcessEventAsync(TelemetryEvent telemetryEvent, string partitionId, CancellationToken cancellationToken)
    {
        // Batch events by partition and window
        var batchKey = $"partition_{partitionId}_{DateTime.UtcNow.Ticks / TimeSpan.TicksPerSecond / (long)_batchWindow.TotalSeconds}";
        
        var batch = await _batchAggregator.GetOrCreateBatchAsync(batchKey, partitionId);
        batch.Add(telemetryEvent);
        
        if (batch.Count >= _maxBatchSize)
        {
            await _batchAggregator.FlushBatchAsync(batchKey, cancellationToken);
        }
    }
}

// Checkpoint manager for reliable state recovery
public class CheckpointManager
{
    private readonly EventProcessorClient _client;
    private readonly ILogger<CheckpointManager> _logger;
    private readonly TimeSpan _checkpointInterval = TimeSpan.FromSeconds(15);
    
    public async Task CustomCheckpointAsync(string partitionId, CheckpointInfo checkpoint)
    {
        var checkpointData = JsonSerializer.SerializeToUtf8Bytes(checkpoint);
        var blobName = $"{partitionId}/checkpoint.json";
        
        // Store detailed checkpoint information
        var blobClient = _client.GetCheckpointStore().GetBlobContainerClient();
        var blob = blobClient.GetBlobClient(blobName);
        
        await blob.UploadAsync(
            new BinaryData(checkpointData),
            overwrite: true);
        
        _logger.LogInformation($"Checkpoint saved for partition {partitionId}, sequence {checkpoint.SequenceNumber}");
    }
}
```

Event Hubs Configuration:

```json
{
  "EventHub": {
    "ConnectionString": "Endpoint=sb://myeventhub.servicebus.windows.net/;SharedAccessKeyName=...;SharedAccessKey=...",
    "EventHubName": "telemetry-hub",
    "ConsumerGroup": "processor-group",
    "CheckpointContainerName": "eventhub-checkpoints",
    "BatchSize": 500,
    "MaxBatchWaitTime": "00:00:05",
    "EnableCheckpointing": true,
    "CheckpointInterval": "00:00:15",
    "PrefetchCount": 300,
    "CacheEventCount": 100
  }
}
```

Best Practices Summary:

1. Implement proper checkpointing
2. Use batch processing for improved throughput
3. Configure optimal prefetch and cache settings
4. Implement partition management
5. Handle rebalancing events
6. Use event batching
7. Implement retry logic with checkpoint rollback
8. Monitor consumer lag
9. Scale consumers with partitions
10. Use distributed cache for state management

---

PART 5: AZURE STORAGE CHALLENGES

Challenge 9: Blob Storage Performance and Upload Issues

Problem Statement:
Your application experiences slow uploads, download failures, and high latency when working with Azure Blob Storage for large files.

Root Cause Analysis:

1. Incorrect block size configuration
2. Lack of parallel uploads
3. Missing retry logic
4. Inefficient stream handling
5. No content caching

Solution Architecture:

```csharp
// Solution: Optimized Blob Storage Implementation
public class OptimizedBlobStorageService
{
    private readonly BlobServiceClient _blobServiceClient;
    private readonly ILogger<OptimizedBlobStorageService> _logger;
    private readonly BlobContainerClient _containerClient;
    
    public OptimizedBlobStorageService(BlobServiceClient blobServiceClient, ILogger<OptimizedBlobStorageService> logger)
    {
        _blobServiceClient = blobServiceClient;
        _logger = logger;
        _containerClient = _blobServiceClient.GetBlobContainerClient("uploads");
        _containerClient.CreateIfNotExists(PublicAccessType.Private);
    }
    
    // 1. Parallel block upload for large files
    public async Task<string> UploadLargeFileAsync(Stream fileStream, string fileName, CancellationToken cancellationToken = default)
    {
        var blobName = $"{Guid.NewGuid()}_{fileName}";
        var blobClient = _containerClient.GetBlobClient(blobName);
        
        // Configure upload options for optimal performance
        var uploadOptions = new BlobUploadOptions
        {
            TransferOptions = new StorageTransferOptions
            {
                // Parallel block upload
                MaximumTransferLength = 4 * 1024 * 1024, // 4 MB per block
                InitialTransferLength = 4 * 1024 * 1024,
                MaximumConcurrency = 8, // Parallel uploads
                TransferValidation = new UploadTransferValidationOptions
                {
                    ChecksumAlgorithm = StorageChecksumAlgorithm.MD5
                }
            },
            HttpHeaders = new BlobHttpHeaders
            {
                ContentType = GetContentType(fileName),
                CacheControl = "public, max-age=31536000" // Cache for 1 year
            },
            Metadata = new Dictionary<string, string>
            {
                ["UploadedAt"] = DateTime.UtcNow.ToString("o"),
                ["OriginalFileName"] = fileName,
                ["UploadedBy"] = Environment.MachineName
            },
            AccessTier = AccessTier.Hot
        };
        
        try
        {
            // Enable progress reporting for large files
            if (fileStream.Length > 10 * 1024 * 1024) // > 10 MB
            {
                await blobClient.UploadAsync(fileStream, uploadOptions, cancellationToken);
            }
            else
            {
                // Small files use simple upload
                await blobClient.UploadAsync(fileStream, true, cancellationToken);
            }
            
            _logger.LogInformation($"Uploaded blob {blobName} size {fileStream.Length} bytes");
            return blobClient.Uri.ToString();
        }
        catch (RequestFailedException ex) when (ex.Status == 503 || ex.Status == 408 || ex.Status == 500)
        {
            _logger.LogError(ex, "Transient error during upload");
            // Retry with exponential backoff
            return await RetryUploadAsync(fileStream, fileName, 3, cancellationToken);
        }
    }
    
    // 2. Optimized download with parallel streaming
    public async Task<Stream> DownloadLargeFileAsync(string blobUrl, CancellationToken cancellationToken = default)
    {
        var blobClient = new BlobClient(new Uri(blobUrl), new DefaultAzureCredential());
        
        var downloadOptions = new BlobDownloadOptions
        {
            TransferOptions = new StorageTransferOptions
            {
                MaximumTransferLength = 4 * 1024 * 1024,
                InitialTransferLength = 4 * 1024 * 1024,
                MaximumConcurrency = 6
            }
        };
        
        var response = await blobClient.DownloadStreamingAsync(downloadOptions, cancellationToken);
        return response.Value.Content;
    }
    
    // 3. Range download for large files (resume support)
    public async Task<Stream> DownloadFileRangeAsync(string blobUrl, long startOffset, long endOffset)
    {
        var blobClient = new BlobClient(new Uri(blobUrl), new DefaultAzureCredential());
        
        var options = new BlobDownloadOptions
        {
            Range = new HttpRange(startOffset, endOffset - startOffset + 1)
        };
        
        var response = await blobClient.DownloadStreamingAsync(options);
        return response.Value.Content;
    }
    
    // 4. Async upload with progress tracking
    public async Task UploadWithProgressAsync(Stream fileStream, string fileName, IProgress<UploadProgress> progress)
    {
        var blobName = $"{Guid.NewGuid()}_{fileName}";
        var blobClient = _containerClient.GetBlobClient(blobName);
        
        var options = new BlobUploadOptions
        {
            TransferOptions = new StorageTransferOptions
            {
                MaximumConcurrency = 8,
                MaximumTransferLength = 4 * 1024 * 1024
            },
            ProgressHandler = new Progress<long>(bytesUploaded =>
            {
                var totalBytes = fileStream.Length;
                var percentage = (double)bytesUploaded / totalBytes * 100;
                progress.Report(new UploadProgress
                {
                    BytesUploaded = bytesUploaded,
                    TotalBytes = totalBytes,
                    Percentage = percentage
                });
            })
        };
        
        await blobClient.UploadAsync(fileStream, options);
    }
    
    // 5. Retry logic for upload failures
    private async Task<string> RetryUploadAsync(Stream fileStream, string fileName, int maxRetries, CancellationToken cancellationToken)
    {
        var retries = 0;
        var delay = TimeSpan.FromSeconds(2);
        
        while (retries < maxRetries)
        {
            try
            {
                fileStream.Position = 0; // Reset stream position
                return await UploadLargeFileAsync(fileStream, fileName, cancellationToken);
            }
            catch (RequestFailedException ex) when (ex.Status == 503 || ex.Status == 408 || ex.Status == 500)
            {
                retries++;
                _logger.LogWarning($"Upload retry {retries}/{maxRetries} after {delay}");
                await Task.Delay(delay, cancellationToken);
                delay = TimeSpan.FromSeconds(Math.Pow(2, retries));
            }
        }
        
        throw new Exception($"Upload failed after {maxRetries} retries");
    }
    
    // 6. Generate SAS URL for secure sharing
    public string GenerateSasUrl(string blobName, TimeSpan expiry, BlobSasPermissions permissions = BlobSasPermissions.Read)
    {
        var blobClient = _containerClient.GetBlobClient(blobName);
        var sasBuilder = new BlobSasBuilder
        {
            BlobContainerName = _containerClient.Name,
            BlobName = blobName,
            Resource = "b", // blob
            ExpiresOn = DateTimeOffset.UtcNow.Add(expiry)
        };
        
        sasBuilder.SetPermissions(permissions);
        
        var sasToken = blobClient.GenerateSasUri(sasBuilder);
        return sasToken.ToString();
    }
    
    // 7. Content type detection
    private string GetContentType(string fileName)
    {
        var extension = Path.GetExtension(fileName).ToLower();
        return extension switch
        {
            ".pdf" => "application/pdf",
            ".jpg" => "image/jpeg",
            ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".txt" => "text/plain",
            ".doc" => "application/msword",
            ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".xls" => "application/vnd.ms-excel",
            ".xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ".zip" => "application/zip",
            _ => "application/octet-stream"
        };
    }
}

// Upload progress class
public class UploadProgress
{
    public long BytesUploaded { get; set; }
    public long TotalBytes { get; set; }
    public double Percentage { get; set; }
}

// 8. Blob caching for performance
public class CachedBlobService
{
    private readonly IMemoryCache _cache;
    private readonly OptimizedBlobStorageService _blobService;
    private readonly ILogger<CachedBlobService> _logger;
    
    public async Task<Stream> GetBlobWithCacheAsync(string blobUrl)
    {
        var cacheKey = $"blob_{blobUrl}";
        
        // Try memory cache
        if (_cache.TryGetValue(cacheKey, out byte[] cachedData))
        {
            _logger.LogDebug("Blob cache hit");
            return new MemoryStream(cachedData);
        }
        
        // Download from blob storage
        var blobStream = await _blobService.DownloadLargeFileAsync(blobUrl);
        
        // Cache the content (for small files)
        if (blobStream.Length < 5 * 1024 * 1024) // < 5 MB
        {
            using var ms = new MemoryStream();
            await blobStream.CopyToAsync(ms);
            var data = ms.ToArray();
            
            _cache.Set(cacheKey, data, TimeSpan.FromMinutes(15));
            return new MemoryStream(data);
        }
        
        return blobStream;
    }
}
```

Storage Account Configuration:

```json
{
  "Storage": {
    "ConnectionString": "DefaultEndpointsProtocol=https;AccountName=mystorage;AccountKey=...;EndpointSuffix=core.windows.net",
    "ContainerName": "uploads",
    "MaxConcurrentUploads": 8,
    "BlockSize": 4194304,
    "MaxRetries": 3,
    "RetryDelay": 2000
  }
}
```

Best Practices Summary:

1. Use parallel block uploads for large files
2. Implement progress tracking
3. Configure proper block sizes
4. Use retry logic with exponential backoff
5. Implement content caching
6. Use SAS URLs for secure sharing
7. Set appropriate content types and cache headers
8. Monitor storage metrics
9. Implement archive tiering for old files
10. Use managed identity for authentication

---

Challenge 10: Queue Storage Poison Messages and Processing Failures

Problem Statement:
Messages in Azure Queue Storage are being processed multiple times or getting stuck due to processing failures, causing duplicate processing and business errors.

Root Cause Analysis:

1. Messages not being deleted after processing
2. Visibility timeout too short
3. Poison message handling missing
4. No logging for failed messages
5. Message processing exceptions not caught

Solution Architecture:

```csharp
// Solution: Robust Queue Storage Processing
public class PoisonMessageHandler : IHostedService
{
    private readonly QueueClient _queueClient;
    private readonly QueueClient _poisonQueueClient;
    private readonly ILogger<PoisonMessageHandler> _logger;
    private readonly IDistributedCache _cache;
    private bool _isRunning;
    
    public PoisonMessageHandler(ILogger<PoisonMessageHandler> logger)
    {
        _logger = logger;
        _queueClient = new QueueClient("...", "orders-queue");
        _poisonQueueClient = new QueueClient("...", "orders-queue-poison");
        _cache = new MemoryCache(new MemoryCacheOptions());
        _isRunning = true;
    }
    
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        await ProcessMessagesAsync(cancellationToken);
    }
    
    private async Task ProcessMessagesAsync(CancellationToken cancellationToken)
    {
        while (!cancellationToken.IsCancellationRequested)
        {
            try
            {
                // Receive messages with appropriate visibility timeout
                var response = await _queueClient.ReceiveMessagesAsync(
                    maxMessages: 32, // Batch processing
                    visibilityTimeout: TimeSpan.FromMinutes(5),
                    cancellationToken: cancellationToken);
                
                var messages = response.Value;
                
                if (messages == null || !messages.Any())
                {
                    await Task.Delay(1000, cancellationToken);
                    continue;
                }
                
                await Task.WhenAll(messages.Select(msg => ProcessMessageWithRetryAsync(msg, cancellationToken)));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing queue messages");
                await Task.Delay(5000, cancellationToken);
            }
        }
    }
    
    private async Task ProcessMessageWithRetryAsync(QueueMessage message, CancellationToken cancellationToken)
    {
        try
        {
            // Idempotency check
            if (await IsMessageProcessed(message.MessageId))
            {
                _logger.LogWarning($"Duplicate message {message.MessageId} ignored");
                await _queueClient.DeleteMessageAsync(message.MessageId, message.PopReceipt, cancellationToken);
                return;
            }
            
            // Process message with retry
            await ProcessMessageAsync(message, cancellationToken);
            
            // Delete on success
            await _queueClient.DeleteMessageAsync(message.MessageId, message.PopReceipt, cancellationToken);
            await MarkMessageProcessed(message.MessageId);
            
            _logger.LogInformation($"Processed message {message.MessageId}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, $"Failed to process message {message.MessageId}");
            
            // Check retry count
            var dequeueCount = message.DequeueCount;
            
            if (dequeueCount >= 5) // Move to poison queue
            {
                await MoveToPoisonQueueAsync(message);
                await _queueClient.DeleteMessageAsync(message.MessageId, message.PopReceipt, cancellationToken);
                _logger.LogWarning($"Message {message.MessageId} moved to poison queue");
            }
            else
            {
                // Increase visibility timeout for retry
                await _queueClient.UpdateMessageAsync(
                    message.MessageId,
                    message.PopReceipt,
                    visibilityTimeout: TimeSpan.FromMinutes(Math.Pow(2, dequeueCount)),
                    cancellationToken: cancellationToken);
                
                _logger.LogWarning($"Message {message.MessageId} retry {dequeueCount + 1}");
            }
        }
    }
    
    private async Task ProcessMessageAsync(QueueMessage message, CancellationToken cancellationToken)
    {
        // Deserialize and process
        var orderData = JsonSerializer.Deserialize<OrderEvent>(message.Body.ToString());
        
        // Business logic
        await ProcessOrder(orderData);
        
        // Simulate potential failure
        if (orderData.OrderId == 999)
        {
            throw new Exception("Simulated processing error");
        }
    }
    
    private async Task MoveToPoisonQueueAsync(QueueMessage message)
    {
        // Copy to poison queue
        await _poisonQueueClient.SendMessageAsync(
            message.Body,
            visibilityTimeout: TimeSpan.Zero);
        
        // Log poison message
        await LogPoisonMessage(message);
    }
    
    private async Task LogPoisonMessage(QueueMessage message)
    {
        var poisonLog = new
        {
            MessageId = message.MessageId,
            Body = message.Body.ToString(),
            DequeueCount = message.DequeueCount,
            InsertedOn = message.InsertedOn,
            ExpiresOn = message.ExpiresOn,
            MovedToPoisonAt = DateTime.UtcNow,
            Reason = "MaxRetryExceeded"
        };
        
        // Store in table storage or log analytics
        _logger.LogError("Poison message: {@PoisonLog}", poisonLog);
    }
    
    private async Task<bool> IsMessageProcessed(string messageId)
    {
        var cacheKey = $"processed_{messageId}";
        var isProcessed = await _cache.GetStringAsync(cacheKey);
        return !string.IsNullOrEmpty(isProcessed);
    }
    
    private async Task MarkMessageProcessed(string messageId)
    {
        var cacheKey = $"processed_{messageId}";
        await _cache.SetStringAsync(
            cacheKey,
            "processed",
            new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1)
            });
    }
    
    public Task StopAsync(CancellationToken cancellationToken)
    {
        _isRunning = false;
        return Task.CompletedTask;
    }
}

// Poison queue monitoring service
public class PoisonQueueMonitor
{
    private readonly QueueClient _poisonQueueClient;
    private readonly ILogger<PoisonQueueMonitor> _logger;
    private readonly IAlertService _alertService;
    
    public async Task MonitorPoisonQueueAsync(CancellationToken cancellationToken)
    {
        while (!cancellationToken.IsCancellationRequested)
        {
            var properties = await _poisonQueueClient.GetPropertiesAsync(cancellationToken);
            var count = properties.Value.ApproximateMessagesCount;
            
            if (count > 10) // Alert threshold
            {
                await _alertService.SendAlertAsync(
                    $"High poison queue count: {count} messages",
                    AlertSeverity.Warning);
            }
            
            // Process poison queue
            var messages = await _poisonQueueClient.ReceiveMessagesAsync(
                maxMessages: 10,
                visibilityTimeout: TimeSpan.FromMinutes(1),
                cancellationToken: cancellationToken);
            
            foreach (var message in messages.Value)
            {
                await ProcessPoisonMessageAsync(message);
            }
            
            await Task.Delay(TimeSpan.FromMinutes(5), cancellationToken);
        }
    }
    
    private async Task ProcessPoisonMessageAsync(QueueMessage message)
    {
        try
        {
            // Examine poison message
            var body = message.Body.ToString();
            var error = JsonSerializer.Deserialize<PoisonMessage>(body);
            
            // Log for investigation
            _logger.LogError("Poison message: {@PoisonMessage}", error);
            
            // Send to error handling team
            await SendToErrorQueueAsync(message);
            
            // Delete from poison queue
            await _poisonQueueClient.DeleteMessageAsync(message.MessageId, message.PopReceipt);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing poison message");
        }
    }
}
```

Queue Configuration:

```json
{
  "QueueStorage": {
    "ConnectionString": "DefaultEndpointsProtocol=https;AccountName=myqueue;AccountKey=...;EndpointSuffix=core.windows.net",
    "QueueName": "orders-queue",
    "PoisonQueueName": "orders-queue-poison",
    "VisibilityTimeout": "00:05:00",
    "MaxDequeueCount": 5,
    "MessageTTL": "P7D",
    "BatchSize": 32,
    "MaxRetries": 5
  }
}
```

Best Practices Summary:

1. Implement poison queue handling
2. Use idempotency for duplicate prevention
3. Configure appropriate visibility timeout
4. Implement retry with exponential backoff
5. Monitor queue length and poison messages
6. Log all processing failures
7. Use batch processing for throughput
8. Implement message deduplication
9. Send alerts on poison queue thresholds
10. Implement graceful shutdown

---

PART 6: AZURE MONITORING CHALLENGES

Challenge 11: Application Performance Monitoring (APM) Issues

Problem Statement:
Your .NET application lacks proper monitoring, making it difficult to identify performance bottlenecks and troubleshoot issues in production.

Root Cause Analysis:

1. Missing telemetry instrumentation
2. Incorrect Log Level configuration
3. No performance metrics collection
4. Missing distributed tracing
5. No custom dashboards

Solution Architecture:

```csharp
// Solution: Comprehensive Monitoring Implementation
public class MonitoringConfiguration
{
    public void ConfigureMonitoring(IServiceCollection services, IConfiguration configuration)
    {
        // 1. Configure Application Insights
        services.AddApplicationInsightsTelemetry(new ApplicationInsightsServiceOptions
        {
            ConnectionString = configuration["ApplicationInsights:ConnectionString"],
            EnableAdaptiveSampling = true,
            EnableAppServicesHeartbeatTelemetry = true,
            EnableDependencyTrackingTelemetryModule = true,
            EnablePerformanceCounterCollectionModule = true,
            EnableRequestTrackingTelemetryModule = true,
            EnableAzureInstanceMetadataTelemetryModule = true,
            EnableEventCounterCollectionModule = true,
            QuickPulseInitializationDelay = TimeSpan.FromSeconds(2),
            RequestCollectionOptions = new RequestCollectionOptions
            {
                InjectResponseHeaders = true,
                EnableW3CDistributedTracing = true,
                EnableAutoTrackingTelemetryModule = true
            }
        });
        
        // 2. Add custom telemetry processors
        services.AddSingleton<ITelemetryProcessor, CustomTelemetryProcessor>();
        services.AddSingleton<ITelemetryInitializer, CustomTelemetryInitializer>();
        
        // 3. Add metrics collection
        services.AddMetrics();
        services.AddSingleton<MetricCollectorService>();
        services.AddHostedService<MetricCollectorBackgroundService>();
        
        // 4. Add distributed tracing
        services.AddOpenTelemetry()
            .WithTracing(tracing =>
            {
                tracing
                    .AddAspNetCoreInstrumentation()
                    .AddHttpClientInstrumentation()
                    .AddSqlClientInstrumentation()
                    .AddAzureClientInstrumentation()
                    .AddSource(DiagnosticsConfig.ActivitySource.Name)
                    .AddJaegerExporter()
                    .AddConsoleExporter();
            })
            .WithMetrics(metrics =>
            {
                metrics
                    .AddAspNetCoreInstrumentation()
                    .AddHttpClientInstrumentation()
                    .AddRuntimeInstrumentation()
                    .AddProcessInstrumentation()
                    .AddMeter(DiagnosticsConfig.Meter.Name)
                    .AddPrometheusExporter();
            });
        
        // 5. Add structured logging
        services.AddLogging(logging =>
        {
            logging.ClearProviders();
            logging.AddApplicationInsights();
            logging.AddConsole(options => options.FormatterName = "json");
            logging.AddSerilog(new LoggerConfiguration()
                .ReadFrom.Configuration(configuration)
                .Enrich.FromLogContext()
                .Enrich.WithMachineName()
                .Enrich.WithProcessId()
                .Enrich.WithThreadId()
                .WriteTo.ApplicationInsights(
                    configuration["ApplicationInsights:ConnectionString"],
                    TelemetryConverter.Traces)
                .CreateLogger());
        });
        
        // 6. Health checks with detailed status
        services.AddHealthChecks()
            .AddApplicationInsightsPublisher()
            .AddDbContextCheck<AppDbContext>("Database")
            .AddAzureServiceBusQueue("orders-queue")
            .AddUrlGroup(new Uri("https://api.example.com"), "ExternalAPI")
            .AddCheck<CustomHealthCheck>("Custom");
    }
}

// Custom telemetry processor
public class CustomTelemetryProcessor : ITelemetryProcessor
{
    private readonly ITelemetryProcessor _next;
    private readonly ILogger<CustomTelemetryProcessor> _logger;
    
    public CustomTelemetryProcessor(ITelemetryProcessor next, ILogger<CustomTelemetryProcessor> logger)
    {
        _next = next;
        _logger = logger;
    }
    
    public void Process(ITelemetry telemetry)
    {
        // Enrich all telemetry
        if (telemetry is RequestTelemetry request)
        {
            // Add custom properties
            request.Properties["Environment"] = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
            request.Properties["ApplicationVersion"] = Assembly.GetExecutingAssembly().GetName().Version.ToString();
            
            // Track performance
            if (request.Duration > TimeSpan.FromSeconds(5))
            {
                _logger.LogWarning($"Slow request detected: {request.Name} took {request.Duration}");
            }
        }
        
        if (telemetry is ExceptionTelemetry exception)
        {
            // Track exceptions with additional context
            exception.Properties["CorrelationId"] = Activity.Current?.RootId;
            exception.Properties["MachineName"] = Environment.MachineName;
            
            // Track business impact
            if (exception.Exception is BusinessException)
            {
                exception.Properties["Severity"] = "High";
                exception.SeverityLevel = SeverityLevel.Error;
            }
        }
        
        if (telemetry is DependencyTelemetry dependency)
        {
            // Track dependencies
            dependency.Properties["CallerMethod"] = dependency.Properties.GetValueOrDefault("CallerMethod", "Unknown");
        }
        
        // Pass to next processor
        _next.Process(telemetry);
    }
}

// Custom telemetry initializer
public class CustomTelemetryInitializer : ITelemetryInitializer
{
    public void Initialize(ITelemetry telemetry)
    {
        telemetry.Context.Operation.Name = Activity.Current?.OperationName;
        telemetry.Context.Session.Id = Guid.NewGuid().ToString();
        telemetry.Context.User.AuthenticatedUserId = Thread.CurrentPrincipal?.Identity?.Name;
        telemetry.Context.Properties["ServiceInstance"] = Environment.MachineName;
        telemetry.Context.Properties["ApplicationId"] = Environment.GetEnvironmentVariable("WEBSITE_SITE_NAME") ?? "localhost";
        
        // Add correlation ID
        if (Activity.Current != null)
        {
            telemetry.Context.Operation.Id = Activity.Current.RootId;
            telemetry.Context.Operation.ParentId = Activity.Current.ParentId;
        }
    }
}

// Metric collection service
public class MetricCollectorService : BackgroundService
{
    private readonly IMeterFactory _meterFactory;
    private readonly Counter<int> _requestCounter;
    private readonly Histogram<double> _requestDuration;
    private readonly UpDownCounter<int> _activeConnections;
    private readonly ILogger<MetricCollectorService> _logger;
    
    public MetricCollectorService(IMeterFactory meterFactory, ILogger<MetricCollectorService> logger)
    {
        _meterFactory = meterFactory;
        _logger = logger;
        
        var meter = _meterFactory.Create("CustomMetrics", "1.0.0");
        _requestCounter = meter.CreateCounter<int>("api.requests.total", "requests", "Total API requests");
        _requestDuration = meter.CreateHistogram<double>("api.requests.duration", "ms", "Request duration in milliseconds");
        _activeConnections = meter.CreateUpDownCounter<int>("api.connections.active", "connections", "Active connections");
    }
    
    public void TrackRequest(string endpoint, int statusCode, long durationMs)
    {
        _requestCounter.Add(1, new KeyValuePair<string, object?>[]
        {
            new("endpoint", endpoint),
            new("status_code", statusCode)
        });
        
        _requestDuration.Record(durationMs, new KeyValuePair<string, object?>[]
        {
            new("endpoint", endpoint),
            new("status_code", statusCode)
        });
    }
    
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                // Collect custom metrics
                var activeConnections = GetActiveConnections();
                _activeConnections.Add(activeConnections);
                
                // Log metrics periodically
                _logger.LogInformation("Metrics: ActiveConnections={ActiveConnections}, " +
                                      "MemoryUsed={MemoryUsed}MB",
                                      activeConnections,
                                      GC.GetTotalMemory(false) / (1024 * 1024));
                
                await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error collecting metrics");
                await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
            }
        }
    }
    
    private int GetActiveConnections()
    {
        // Get active connections from SignalR or other sources
        return 42;
    }
}

// Custom health check with detailed metrics
public class CustomHealthCheck : IHealthCheck
{
    private readonly IMemoryCache _cache;
    private readonly ILogger<CustomHealthCheck> _logger;
    
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        try
        {
            // Check database
            var dbHealthy = await CheckDatabaseAsync();
            
            // Check external services
            var externalHealthy = await CheckExternalServicesAsync();
            
            // Check internal state
            var memoryUsage = GC.GetTotalMemory(false);
            var memoryLimit = GetMemoryLimit();
            
            var issues = new List<string>();
            
            if (!dbHealthy)
                issues.Add("Database unavailable");
                
            if (!externalHealthy)
                issues.Add("External services unavailable");
            
            if (memoryUsage > memoryLimit * 0.9)
                issues.Add($"High memory usage: {memoryUsage / (1024 * 1024)} MB");
            
            if (issues.Any())
            {
                return HealthCheckResult.Unhealthy(string.Join("; ", issues));
            }
            
            return HealthCheckResult.Healthy("All systems operational");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Health check failed");
            return HealthCheckResult.Unhealthy("Health check failed", ex);
        }
    }
    
    private Task<bool> CheckDatabaseAsync()
    {
        // Database health check
        return Task.FromResult(true);
    }
    
    private Task<bool> CheckExternalServicesAsync()
    {
        // External service health check
        return Task.FromResult(true);
    }
    
    private long GetMemoryLimit()
    {
        // Get memory limit from environment
        return Environment.WorkingSet;
    }
}

// Performance monitoring middleware
public class PerformanceMonitoringMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<PerformanceMonitoringMiddleware> _logger;
    private readonly MetricCollectorService _metricCollector;
    
    public PerformanceMonitoringMiddleware(RequestDelegate next, ILogger<PerformanceMonitoringMiddleware> logger, MetricCollectorService metricCollector)
    {
        _next = next;
        _logger = logger;
        _metricCollector = metricCollector;
    }
    
    public async Task InvokeAsync(HttpContext context)
    {
        var startTime = DateTime.UtcNow;
        var stopwatch = Stopwatch.StartNew();
        
        try
        {
            await _next(context);
        }
        finally
        {
            stopwatch.Stop();
            var elapsedMs = stopwatch.ElapsedMilliseconds;
            
            // Log performance
            _logger.LogInformation("Performance: {Method} {Path} took {ElapsedMs}ms, Status={StatusCode}",
                context.Request.Method,
                context.Request.Path,
                elapsedMs,
                context.Response.StatusCode);
            
            // Track metrics
            _metricCollector.TrackRequest(
                context.Request.Path,
                context.Response.StatusCode,
                elapsedMs);
            
            // Alert on slow requests
            if (elapsedMs > 3000)
            {
                _logger.LogWarning("Slow request: {Method} {Path} took {ElapsedMs}ms",
                    context.Request.Method,
                    context.Request.Path,
                    elapsedMs);
            }
        }
    }
}
```

Application Insights Configuration:

```json
{
  "ApplicationInsights": {
    "ConnectionString": "InstrumentationKey=...;IngestionEndpoint=https://...",
    "EnableAdaptiveSampling": true,
    "Sampling": {
      "Percentage": 20,
      "MaxRequestsPerSecond": 5
    },
    "TelemetryChannel": {
      "StorageFolder": "C:\\Temp\\ApplicationInsights",
      "MaxTelemetryBufferCapacity": 1000
    }
  },
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft": "Warning",
      "Microsoft.Hosting.Lifetime": "Information",
      "MyApp": "Debug"
    }
  },
  "HealthChecks": {
    "Timeout": "00:00:10",
    "Enabled": true
  }
}
```

Best Practices Summary:

1. Implement comprehensive telemetry
2. Use distributed tracing
3. Configure proper sampling
4. Add custom metrics
5. Implement health checks
6. Configure structured logging
7. Set up performance monitoring
8. Create custom dashboards
9. Alert on critical conditions
10. Use correlation IDs for tracking

---

PART 7: AZURE SCALING CHALLENGES

Challenge 12: Autoscaling Configuration and Performance

Problem Statement:
Your application doesn't scale properly under load, causing performance degradation and wasted resources during low traffic.

Root Cause Analysis:

1. Incorrect scaling rules
2. Slow startup time
3. No autoscaling configuration
4. Resource limits not optimized
5. Cold start issues

Solution Architecture:

```csharp
// Solution: Comprehensive Scaling Configuration
public class ScalingConfiguration
{
    public void ConfigureScaling(IServiceCollection services)
    {
        // 1. Configure for scaling readiness
        services.AddHealthChecks()
            .AddCheck<StartupHealthCheck>("Startup")
            .AddCheck<DatabaseHealthCheck>("Database")
            .AddCheck<ExternalApiHealthCheck>("ExternalAPI");
        
        // 2. Enable graceful shutdown
        services.Configure<HostOptions>(options =>
        {
            options.ShutdownTimeout = TimeSpan.FromSeconds(30);
        });
        
        // 3. Implement warmup endpoints
        services.AddHostedService<ApplicationWarmupService>();
    }
}

// Application warmup service
public class ApplicationWarmupService : IHostedService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<ApplicationWarmupService> _logger;
    
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("Application warming up...");
        
        try
        {
            // Warm up endpoints
            var client = _httpClientFactory.CreateClient();
            
            // Call warmup endpoints
            await client.GetAsync("https://localhost:5001/warmup");
            await client.GetAsync("https://localhost:5001/health/ready");
            
            // Warm up database
            await WarmupDatabase(cancellationToken);
            
            // Preload cache
            await PreloadCache(cancellationToken);
            
            _logger.LogInformation("Application warmup completed");
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Application warmup failed");
        }
    }
    
    public Task StopAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("Application stopping...");
        return Task.CompletedTask;
    }
    
    private async Task WarmupDatabase(CancellationToken cancellationToken)
    {
        // Database warmup
        await Task.Delay(100, cancellationToken);
    }
    
    private async Task PreloadCache(CancellationToken cancellationToken)
    {
        // Cache preload
        await Task.Delay(100, cancellationToken);
    }
}

// Scaling readiness health check
public class ScalingReadinessCheck : IHealthCheck
{
    private readonly ILogger<ScalingReadinessCheck> _logger;
    private DateTime _startupTime = DateTime.UtcNow;
    private bool _isReady = false;
    
    public ScalingReadinessCheck(ILogger<ScalingReadinessCheck> logger)
    {
        _logger = logger;
    }
    
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        var uptime = DateTime.UtcNow - _startupTime;
        
        // Minimum warmup time
        if (uptime < TimeSpan.FromSeconds(30))
        {
            _logger.LogInformation("Application still warming up, {Uptime} elapsed", uptime);
            return Task.FromResult(HealthCheckResult.Unhealthy("Application warming up"));
        }
        
        _isReady = true;
        return Task.FromResult(HealthCheckResult.Healthy("Application is ready for traffic"));
    }
}

// Load simulation for testing scaling
public class LoadTestService : BackgroundService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<LoadTestService> _logger;
    private readonly int _requestCount = 100;
    private readonly int _concurrency = 10;
    
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await SimulateLoad(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }
    
    private async Task SimulateLoad(CancellationToken cancellationToken)
    {
        _logger.LogInformation("Simulating load with {Concurrency} concurrent requests", _concurrency);
        
        var tasks = new List<Task>();
        var semaphore = new SemaphoreSlim(_concurrency);
        
        for (int i = 0; i < _requestCount; i++)
        {
            await semaphore.WaitAsync(cancellationToken);
            
            tasks.Add(Task.Run(async () =>
            {
                try
                {
                    var client = _httpClientFactory.CreateClient();
                    var response = await client.GetAsync("https://localhost:5001/api/orders", cancellationToken);
                    
                    if (response.IsSuccessStatusCode)
                    {
                        _logger.LogDebug("Request successful");
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Request failed");
                }
                finally
                {
                    semaphore.Release();
                }
            }, cancellationToken));
        }
        
        await Task.WhenAll(tasks);
        _logger.LogInformation("Load simulation completed");
    }
}
```

Autoscaling Configuration:

```yaml
# Azure Challenges & Solutions Guide for .NET Developers — Extended Edition (Deepseek)
apiVersion: Microsoft.Web/sites/config
kind: webapp
name: myapp
properties:
  alwaysOn: true
  minTlsVersion: "1.2"
  http20Enabled: true
  remoteDebuggingEnabled: false
  autoHealEnabled: true
  autoHealRules:
    triggers:
      requests:
        count: 100
        timeInterval: "00:01:00"
      slowRequests:
        timeTaken: "00:00:05"
        count: 10
        timeInterval: "00:01:00"
      statusCodes:
        - statusCode: 500
          count: 10
          timeInterval: "00:01:00"
    actions:
      actionType: "Recycle"

# Azure Challenges & Solutions Guide for .NET Developers — Extended Edition (Deepseek)
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: myapp-scaler
spec:
  scaleTargetRef:
    name: myapp
  minReplicaCount: 1
  maxReplicaCount: 20
  pollingInterval: 15
  cooldownPeriod: 180
  triggers:
  - type: cpu
    metadata:
      type: Utilization
      value: "70"
  - type: memory
    metadata:
      type: Utilization
      value: "80"
  - type: azure-servicebus
    metadata:
      queueName: orders-queue
      namespace: mynamespace.servicebus.windows.net
      messageCount: "10"
    authenticationRef:
      name: servicebus-auth
  - type: prometheus
    metadata:
      serverAddress: http://prometheus.monitoring.svc:9090
      metricName: http_requests_total
      threshold: "100"
      query: sum(rate(http_requests_total[2m]))
```

Scaling Best Practices Summary:

Aspect Best Practice Impact
Minimum Replicas Keep at least 1-2 replicas Reduces cold starts
Maximum Replicas Set based on resource limits Prevents resource exhaustion
Scaling Rules Use multiple triggers (CPU, memory, queue length) Ensures responsive scaling
Cooldown Period Set appropriate cooldown Prevents thrashing
Warmup Implement startup warmup Improves first request latency
Health Checks Configure readiness probes Prevents traffic to unhealthy instances
Graceful Shutdown Implement proper shutdown Prevents request failures
Resource Limits Configure CPU/memory limits Ensures predictable performance
Connection Pooling Optimize connection settings Reduces connection overhead
Caching Implement multi-level caching Reduces backend load

C# Scaling Best Practices Code:

```csharp
// 1. Configure connection pooling for optimal scaling
public class ConnectionPoolingConfiguration
{
    public void Configure(IServiceCollection services)
    {
        // Database pooling
        services.AddDbContextPool<AppDbContext>(options =>
        {
            options.UseSqlServer("...", sqlOptions =>
            {
                sqlOptions.MinPoolSize = 10;  // Minimum connections
                sqlOptions.MaxPoolSize = 100;  // Maximum connections
                sqlOptions.PoolIdleTimeout = 30; // Idle timeout in seconds
            });
        });
        
        // HTTP client pooling
        services.AddHttpClient("ExternalApi")
            .ConfigurePrimaryHttpMessageHandler(() =>
            {
                var handler = new SocketsHttpHandler
                {
                    PooledConnectionLifetime = TimeSpan.FromMinutes(5),
                    PooledConnectionIdleTimeout = TimeSpan.FromMinutes(2),
                    MaxConnectionsPerServer = 50,
                    EnableMultipleHttp2Connections = true
                };
                return handler;
            });
        
        // Redis connection pooling
        services.AddSingleton<IConnectionMultiplexer>(sp =>
        {
            var options = ConfigurationOptions.Parse("...");
            options.AbortOnConnectFail = false;
            options.DefaultDatabase = 0;
            options.ConnectTimeout = 10000;
            options.SyncTimeout = 5000;
            options.KeepAlive = 180;
            options.MaxConnectAttempts = 3;
            return ConnectionMultiplexer.Connect(options);
        });
    }
}

// 2. Implement progressive scaling readiness
public class ProgressiveScalingHealthCheck : IHealthCheck
{
    private readonly ILogger<ProgressiveScalingHealthCheck> _logger;
    private DateTime _startupTime = DateTime.UtcNow;
    private int _processedRequests = 0;
    
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        var uptime = DateTime.UtcNow - _startupTime;
        Interlocked.Increment(ref _processedRequests);
        
        // Progressive readiness
        if (uptime < TimeSpan.FromSeconds(10))
        {
            return Task.FromResult(HealthCheckResult.Unhealthy("Application starting"));
        }
        else if (uptime < TimeSpan.FromSeconds(30) && _processedRequests < 10)
        {
            return Task.FromResult(HealthCheckResult.Degraded("Application warming up"));
        }
        else
        {
            return Task.FromResult(HealthCheckResult.Healthy("Application ready"));
        }
    }
}
```

---

CONCLUSION

This comprehensive guide covers the most common challenges faced when deploying .NET applications on Azure, including:

Key Challenge Categories:

1. Identity & Security
   · Managed Identity configuration
   · Token management and refresh
   · RBAC permissions
2. Compute Services
   · App Service cold starts
   · Container App scaling
   · Performance optimization
3. Data Services
   · SQL Database performance
   · Cosmos DB partition management
   · Storage optimization
4. Messaging
   · Service Bus ordering
   · Event Hubs checkpointing
   · Queue poison messages
5. Monitoring
   · APM implementation
   · Distributed tracing
   · Health checks
6. Scaling
   · Autoscaling configuration
   · Connection pooling
   · Warmup strategies

Best Practices Summary:

1. Always use Managed Identities for passwordless authentication
2. Implement retry logic with exponential backoff
3. Use distributed caching for performance
4. Configure proper health checks for scaling
5. Implement distributed tracing for debugging
6. Use structured logging for better monitoring
7. Set up autoscaling with multiple triggers
8. Implement the Outbox Pattern for reliable messaging
9. Use connection pooling for database and HTTP clients
10. Monitor everything with Application Insights

Architecture Decision Matrix:

Concern Solution Azure Service
Identity Managed Identity Microsoft Entra ID
Security Secret Management Key Vault
Compute Container Hosting Container Apps
Data Relational Database Azure SQL
Data NoSQL Database Cosmos DB
Messaging Message Queue Service Bus
Streaming Event Streaming Event Hubs
Caching Distributed Cache Redis Cache
Monitoring APM Application Insights
Logging Centralized Logging Log Analytics
Scaling Auto-scaling KEDA

This guide provides a solid foundation for building resilient, scalable, and well-monitored .NET applications on Azure. Each solution includes practical code examples that can be adapted to your specific use cases.

<!-- examples:start -->
## More examples & practice

This guide has long C# solutions. These examples add what it only mentions: defining identity and roles in Bicep, checkpointing in batches, a keyless user delegation SAS, a KQL query for failures, and an autoscale rule set from the CLI.

### Example 1 — Prevent Challenge 1 in Bicep (identity and role as code)
The note says to prevent 403 errors by defining the identity and role in Bicep. This template creates the web app with a system identity and grants it Key Vault Secrets User on the vault, so nobody can forget the step.
```bicep
param location string = resourceGroup().location
param appName string
param planId string
param vaultName string

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: vaultName
}

resource app 'Microsoft.Web/sites@2023-01-01' = {
  name: appName
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: planId
    httpsOnly: true
    siteConfig: { alwaysOn: true, minTlsVersion: '1.2' }
  }
}

// Built-in role: Key Vault Secrets User
var secretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6'

resource kvRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, app.id, secretsUserRoleId)
  scope: vault
  properties: {
    principalId: app.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', secretsUserRoleId)
  }
}
```
```bash
az deployment group create -g rg-app --template-file main.bicep \
  --parameters appName=my-app planId=<planResourceId> vaultName=kv-myapp
```
**Why it matters:** The scope is the vault itself, the identity is created in the same deployment, and the role name is a stable `guid()` so redeploying does not fail.

### Example 2 — Checkpoint every N events, not every event (Challenge 8)
The note's consumer calls `UpdateCheckpointAsync` after every event. Each call writes a blob to storage, which slows the processor and adds to lag. Batching the checkpoint is the common fix.
```csharp
using System.Collections.Concurrent;
using Azure.Messaging.EventHubs.Processor;

private const int CheckpointEvery = 100;
private readonly ConcurrentDictionary<string, int> _sinceCheckpoint = new();

private async Task ProcessEventAsync(ProcessEventArgs args)
{
    if (!args.HasEvent) return;

    await HandleAsync(args.Data, args.CancellationToken);

    var count = _sinceCheckpoint.AddOrUpdate(args.Partition.PartitionId, 1, (_, n) => n + 1);
    if (count >= CheckpointEvery)
    {
        await args.UpdateCheckpointAsync(args.CancellationToken);
        _sinceCheckpoint[args.Partition.PartitionId] = 0;
    }
}
```
```text
Partition 0: 100 events processed -> 1 checkpoint write (was 100)
Restart after crash: replay at most the last 99 events from partition 0
```
> [!WARNING]
> Event Hubs is at-least-once. Because you may replay up to N events after a restart, the handler must be idempotent.

**Why it matters:** You trade a small amount of replay for far fewer storage writes. Choose N from how much replay you can tolerate.

### Example 3 — Blob SAS without the account key (user delegation)
The note generates a SAS from the storage account key. A user delegation SAS is signed with Entra ID credentials, so no key is needed and access can be revoked by removing the role.
```csharp
using Azure.Identity;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Sas;

var service = new BlobServiceClient(
    new Uri("https://mystorageacct.blob.core.windows.net"),
    new DefaultAzureCredential());

// Key valid for 1 hour; start slightly in the past to allow for clock skew
UserDelegationKey key = await service.GetUserDelegationKeyAsync(
    DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddHours(1));

var sas = new BlobSasBuilder(BlobSasPermissions.Read, DateTimeOffset.UtcNow.AddMinutes(15))
{
    BlobContainerName = "invoices",
    BlobName = "2026/inv-1001.pdf",
    Resource = "b"
};

var blob = service.GetBlobContainerClient("invoices").GetBlobClient("2026/inv-1001.pdf");
var uri = new BlobUriBuilder(blob.Uri)
{
    Sas = sas.ToSasQueryParameters(key, service.AccountName)
};
Console.WriteLine(uri.ToUri());
```
```text
https://mystorageacct.blob.core.windows.net/invoices/2026/inv-1001.pdf?sv=...&se=...&sp=r&skoid=...&sig=...
```
**Why it matters:** The app identity needs a role that can get the delegation key, such as Storage Blob Data Contributor or Storage Blob Delegator. The link expires in 15 minutes and no key is ever stored.

### Example 4 — Find the failing requests with KQL (Challenge 11)
Users report errors after a deployment. This query on a workspace-based Application Insights resource shows which operations fail, and with which status code.
```kql
AppRequests
| where TimeGenerated > ago(1h)
| summarize
    Total = count(),
    Failed = countif(Success == false),
    P95Ms = percentile(DurationMs, 95)
    by Name, ResultCode
| extend FailRatePct = round(100.0 * Failed / Total, 1)
| where Failed > 0
| order by Failed desc
```
| Name | ResultCode | Total | Failed | P95Ms | FailRatePct |
|---|---|---|---|---|---|
| GET /api/orders/{id} | 500 | 1840 | 212 | 3120 | 11.5 |
| POST /api/orders | 403 | 640 | 640 | 45 | 100.0 |

**Why it matters:** A 100% failure rate with a 403 and a low latency points at identity or RBAC (Challenge 1). A partial rate with high P95 points at a slow dependency.

### Example 5 — Autoscale an App Service plan from the CLI (Challenge 12)
The note shows YAML-style config. With the Azure CLI you create the autoscale setting and a scale-out and scale-in rule for the plan.
```bash
planId=$(az appservice plan show -g rg-app -n plan-app --query id -o tsv)

az monitor autoscale create -g rg-app --resource $planId \
  --resource-type Microsoft.Web/serverfarms \
  --name autoscale-plan-app --min-count 2 --max-count 10 --count 2

az monitor autoscale rule create -g rg-app --autoscale-name autoscale-plan-app \
  --condition "CpuPercentage > 70 avg 10m" --scale out 2

az monitor autoscale rule create -g rg-app --autoscale-name autoscale-plan-app \
  --condition "CpuPercentage < 30 avg 10m" --scale in 1
```
**Why it matters:** Scale out fast (add 2) and scale in slowly (remove 1) with a gap between 70 and 30. That gap stops flapping, where instances are added and removed again and again.

### Practice
1. Why should a Bicep role assignment name use `guid(scope.id, principal, roleId)`?
   **Answer:** The name must be a GUID and must be the same on every deployment. A deterministic `guid()` keeps it idempotent, so redeploying does not create a duplicate or fail.
2. An Event Hubs processor checkpoints every 500 events and crashes. What is the worst case on restart?
   **Answer:** Up to 499 events per partition are processed again. The handler must be idempotent.
3. What role lets an identity request a user delegation key?
   **Answer:** Storage Blob Delegator, or a broader data role such as Storage Blob Data Contributor.
<!-- examples:end -->
