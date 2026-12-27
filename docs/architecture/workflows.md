# Data Processing Workflows

This document describes the end-to-end data processing workflows that keep the MotorMetrics platform updated with the latest vehicle registration and COE bidding data.

## Workflow Sequence Diagram

```mermaid
sequenceDiagram
    participant Trigger as Scheduler/Manual Trigger
    participant API as API Service
    participant WDK as Vercel WDK
    participant Workflow as Workflow Handler
    participant Redis as Redis Cache
    participant LTA as LTA DataMall
    participant DB as PostgreSQL DB
    participant AI as Vercel AI SDK + AI Gateway
    participant Social as Social Media Platforms
    participant Users as End Users

    %% Cars Data Workflow
    Note over Trigger, Social: Cars Data Processing Workflow
    
    Trigger->>+API: POST /workflows/cars
    API->>+WDK: Schedule Cars Workflow
    WDK->>+Workflow: Execute carsWorkflow()
    
    Workflow->>+Redis: Check last_updated:cars timestamp
    Redis-->>-Workflow: Return last update time
    
    Workflow->>+LTA: Download cars CSV file
    LTA-->>-Workflow: Return ZIP file with CSV
    
    Workflow->>Workflow: Extract & parse CSV
    Workflow->>Workflow: Transform data (clean make, vehicle type)
    Workflow->>Workflow: Compare file with stored rows
    
    alt File differs from the table
        Workflow->>Workflow: Check removal limits (a file past them fails the run, nothing is written)
        Workflow->>+DB: Delete and insert the changed months of car records in one transaction
        DB-->>-Workflow: Transaction committed
        Workflow->>+Redis: Update last_updated:cars timestamp
        Redis-->>-Workflow: Confirmation
        
        Workflow->>+DB: Get latest month data
        DB-->>-Workflow: Car registration summary
        
        Workflow->>+AI: Generate car blog post
        AI-->>-Workflow: Generated blog content
        
        Workflow->>+DB: Save blog post
        DB-->>-Workflow: Post saved with slug
        
        Workflow->>+Social: Publish blog announcement
        Social-->>-Workflow: Publishing results
        
    else File matches the table
        Workflow->>Workflow: Skip processing
    end
    
    Workflow-->>-WDK: Return success result
    WDK-->>-API: Workflow completed
    API-->>-Trigger: HTTP 200 response

    %% COE Data Workflow
    Note over Trigger, Social: COE Data Processing Workflow
    
    Trigger->>+API: POST /workflows/coe
    API->>+WDK: Schedule COE Workflow
    WDK->>+Workflow: Execute coeWorkflow()
    
    Workflow->>+Redis: Check last_updated:coe timestamp
    Redis-->>-Workflow: Return last update time
    
    Workflow->>+LTA: Download COE CSV file
    LTA-->>-Workflow: Return ZIP file with CSV
    
    Workflow->>Workflow: Extract & parse CSV
    Workflow->>Workflow: Transform COE data
    Workflow->>Workflow: Compare file with stored rows
    
    alt File differs from the table
        Workflow->>Workflow: Check removal limits (a file past them fails the run, nothing is written)
        Workflow->>+DB: Delete and insert the changed months of COE records in one transaction
        DB-->>-Workflow: Transaction committed
        Workflow->>+Redis: Update last_updated:coe timestamp
        Redis-->>-Workflow: Confirmation
        
        Workflow->>+DB: Get latest COE results
        DB-->>-Workflow: COE bidding summary
        
        alt Both bidding exercises complete
            Workflow->>+AI: Generate COE blog post
            AI-->>-Workflow: Generated blog content
            
            Workflow->>+DB: Save blog post
            DB-->>-Workflow: Post saved with slug
            
            Workflow->>+Social: Publish blog announcement
            Social-->>-Workflow: Publishing results
        end
        
    else File matches the table
        Workflow->>Workflow: Skip processing
    end
    
    Workflow-->>-WDK: Return success result
    WDK-->>-API: Workflow completed
    API-->>-Trigger: HTTP 200 response

    %% Error Handling Flow
    Note over Trigger, Social: Error Handling
    
    alt Workflow Error Occurs
        Workflow->>Workflow: Catch error
        Workflow->>+Social: Send Discord error notification
        Social-->>-Workflow: Notification sent
        Workflow-->>WDK: Return error result
    end

    %% User Access Flow
    Note over Users, DB: User Data Access
    Users->>+API: GET /v1/cars or /v1/coe
    API->>+Redis: Check cache
    alt Cache hit
        Redis-->>-API: Return cached data
    else Cache miss
        API->>+DB: Query fresh data
        DB-->>-API: Return query results
        API->>Redis: Cache results
    end
    API-->>-Users: Return JSON response
```

## Workflow Components

### 1. Cars Data Processing Workflow

**Purpose**: Process monthly vehicle registration data from LTA DataMall

**Trigger**:
- Scheduled: Every hour during business hours (9 AM - 6 PM, Mon-Fri)

**Process Flow**:

1. **Timestamp Check**: Query Redis for `last_updated:cars` to determine if processing is needed
2. **File Download**: Fetch "Monthly New Registration of Cars by Make.zip" from LTA DataMall
3. **Data Extraction**: Extract and parse the CSV file
4. **Data Transformation**:
   - Clean special characters from make names
   - Normalize vehicle type classifications
   - Convert string numbers to integers
5. **Change Detection**: Compare the file with the stored rows, one digest per month
6. **Database Update**: Replace the months that differ, deleting and inserting in one transaction. Files that would remove more than a correction are refused
7. **Cache Update**: Update Redis timestamp for successful processing
8. **Blog Generation**: Create AI-powered blog post analyzing latest data
9. **Social Media**: Announce new blog post across configured platforms

**Data Sources**: `Monthly New Registration of Cars by Make.zip`

**Key Fields Processed**:
- `month`: YYYY-MM format
- `make`: Vehicle manufacturer (normalized)
- `fuel_type`: Petrol, Diesel, Electric, Hybrid
- `vehicle_type`: Cars, Motorcycles, Buses, etc.
- `number`: Registration count

### 2. COE Data Processing Workflow

**Purpose**: Process Certificate of Entitlement bidding results

**Trigger**:
- Scheduled: Every hour during business hours

**Process Flow**:

1. **Timestamp Check**: Query Redis for `last_updated:coe`
2. **File Download**: Fetch COE bidding results from LTA DataMall
3. **Data Processing**: Parse COE bidding data and PQP rates, each in its own step
4. **Change Detection**: Compare each file with the stored rows
5. **Database Updates**: Replace the months that differ, deleting and inserting in one transaction per table
6. **Conditional Blog Generation**: 
   - Generate blog posts only when both bidding exercises are complete (`bidding_no = 2`)
   - Provides comprehensive monthly COE analysis
7. **Social Media**: Announce completed bidding results and blog posts

**Data Sources**:
- COE bidding results CSV
- Prevailing Quota Premium (PQP) rates

**Key Fields Processed**:
- `month`: Bidding month
- `bidding_no`: Exercise number (1 or 2)
- `vehicle_class`: COE category
- `quota`: Available certificates
- `bids_received`: Total bids submitted
- `premium`: Winning premium (SGD)

### 3. Blog Generation Workflow

**Purpose**: Create AI-powered market insights from processed data

**AI Integration**: Vercel AI SDK via AI Gateway (`openai/gpt-5.6-luna`) for content generation

**Content Creation Process**:

1. **Data Analysis**: Analyze latest month's data for trends and insights
2. **Content Generation**: Use LLM to create comprehensive blog posts
3. **Structured Output**: Generate title, content, excerpt, and metadata
4. **SEO Optimization**: Create SEO-friendly slugs and descriptions
5. **Storage**: Save to database with duplicate prevention
6. **Social Distribution**: Announce new content across platforms

**Blog Post Features**:
- Executive summaries with key insights
- Data tables for fuel type and vehicle type breakdowns
- Market trend analysis and implications
- Professional market commentary
- Reading time estimation
- AI attribution and model versioning

### 4. Social Media Integration Workflow

**Purpose**: Distribute updates across multiple social platforms

**Supported Platforms**:
- **Discord**: Webhook-based notifications
- **LinkedIn**: Business-focused updates
- **Telegram**: Channel messaging
- **Twitter**: Social media engagement

**Publishing Flow**:
1. **Platform Validation**: Check configuration for each enabled platform
2. **Parallel Publishing**: Simultaneously post to all configured platforms
3. **Error Handling**: Graceful degradation with Discord error notifications
4. **Result Aggregation**: Collect success/failure statistics

## Error Handling and Reliability

### Redundancy Prevention

**Change Detection**: Rows are written only for months where the file and the table differ, including figures LTA corrects later
**Timestamp Tracking**: Redis timestamps prevent duplicate processing
**Database Constraints**: Unique key constraints prevent duplicate records

### Error Recovery

**Workflow State**: Vercel WDK maintains workflow state and enables retries
**Discord Notifications**: Failed workflows trigger Discord alerts with error details
**Graceful Degradation**: Social media failures don't block data processing

### Monitoring and Logging

**Vercel Logs**: Comprehensive logging for all workflow steps
**Console Logging**: Prefixed logs for easy filtering (e.g., `[WORKFLOW]`, `[COE]`)
**Error Tracking**: Detailed error messages with context

## Configuration

### Environment Variables

**Core Workflow**:
- `LTA_DATAMALL_API_KEY`: LTA DataMall access
- `DATABASE_URL`: PostgreSQL connection
- `UPSTASH_REDIS_REST_*`: Redis configuration

**AI Integration**:
- `AI_GATEWAY_API_KEY`: Vercel AI Gateway credential used by Vercel AI SDK

**Social Media**:
- `LINKEDIN_*`: LinkedIn API credentials
- `TELEGRAM_*`: Bot configuration
- `TWITTER_*`: Twitter API credentials

**Error Reporting**:
- `DISCORD_WEBHOOK_URL`: Workflow error notifications

### Scheduling Configuration

**Vercel Cron Schedule**: `0 10 * * *`
- Daily at 10 AM UTC (6 PM SGT)
- Configured in `apps/web/vercel.ts`
- Aligned with LTA DataMall update patterns

## Performance Considerations

### Batch Processing
- Database inserts use batch operations for efficiency
- Large datasets processed in chunks to avoid timeouts

### Caching Strategy
- Redis caching for API responses
- Timestamp-based cache invalidation
- CDN caching for static content

### Resource Optimization
- Vercel Functions with configurable timeouts (up to 60s on Pro plan)
- Singapore region (sin1) for low-latency access to Neon database
- Memory allocation optimized for CSV processing

## Related Documentation

- [System Architecture Overview](./system)
- [Database Schema](./database)
- [API Architecture](./api)
- [Social Media Integration](./social)
