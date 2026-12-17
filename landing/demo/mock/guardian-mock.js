/* Guardian demo mock API — all data is local, no network requests leave the page. */
(() => {
  "use strict";

  const realFetch = window.fetch.bind(window);
  const now = Date.now();
  const iso = (minutesAgo) => new Date(now - minutesAgo * 60_000).toISOString();

  const partitions = [
    {
      name: "checkout",
      labels: { team: "payments", region: "eu-west-1", runtime: "aws", tier: "critical" },
      status: "healthy",
      displayStatus: "Healthy",
      health: "healthy",
      origin: "deployed",
      originLabel: "Deployed",
      originDetail: "Guardian-authored partition",
      lastHealth: "healthy",
      lastDisplayStatus: "Healthy",
      deletionPolicy: "orphan",
      reconciliation: "auto",
      intentCount: 4,
      assetCount: 42,
      healthyAssets: 40,
      attentionAssets: 2,
      failingAssets: 0,
      healthyIntents: 4,
      driftedIntents: 0,
      failedIntents: 0,
      servicesHealthy: 5,
      servicesAttention: 1,
      lastReconciledAt: iso(2),
      lastDeploymentAt: iso(38),
    },
    {
      name: "catalog",
      labels: { team: "commerce", region: "eu-west-1", runtime: "aws", tier: "critical" },
      status: "healthy",
      displayStatus: "Healthy",
      health: "healthy",
      origin: "deployed",
      originLabel: "Deployed",
      originDetail: "Guardian-authored partition",
      lastHealth: "healthy",
      lastDisplayStatus: "Healthy",
      deletionPolicy: "orphan",
      reconciliation: "auto",
      intentCount: 3,
      assetCount: 34,
      healthyAssets: 34,
      attentionAssets: 0,
      failingAssets: 0,
      healthyIntents: 3,
      driftedIntents: 0,
      failedIntents: 0,
      servicesHealthy: 4,
      servicesAttention: 0,
      lastReconciledAt: iso(3),
      lastDeploymentAt: iso(94),
    },
    {
      name: "payments",
      labels: { team: "payments", region: "europe-west1", runtime: "gcp", tier: "critical" },
      status: "attention",
      displayStatus: "Attention",
      health: "attention",
      origin: "deployed",
      originLabel: "Deployed",
      originDetail: "Guardian-authored partition",
      lastHealth: "attention",
      lastDisplayStatus: "Attention",
      deletionPolicy: "orphan",
      reconciliation: "auto",
      intentCount: 3,
      assetCount: 26,
      healthyAssets: 23,
      attentionAssets: 3,
      failingAssets: 0,
      healthyIntents: 2,
      driftedIntents: 1,
      failedIntents: 0,
      servicesHealthy: 3,
      servicesAttention: 1,
      lastReconciledAt: iso(6),
      lastDeploymentAt: iso(142),
      errors: ["payments-worker image drift detected"],
    },
    {
      name: "edge",
      labels: { team: "platform", region: "global", runtime: "kubernetes", tier: "critical" },
      status: "failing",
      displayStatus: "Failing",
      health: "failing",
      origin: "deployed",
      originLabel: "Deployed",
      originDetail: "Guardian-authored partition",
      lastHealth: "failing",
      lastDisplayStatus: "Failing",
      deletionPolicy: "destroy",
      reconciliation: "auto",
      intentCount: 2,
      assetCount: 22,
      healthyAssets: 18,
      attentionAssets: 3,
      failingAssets: 1,
      healthyIntents: 1,
      driftedIntents: 1,
      failedIntents: 0,
      servicesHealthy: 1,
      servicesAttention: 1,
      lastReconciledAt: iso(1),
      lastDeploymentAt: iso(61),
      errors: ["edge-route has no healthy upstream"],
    },
  ];

  const summary = {
    partitions: 4,
    intents: 12,
    assets: 124,
    healthyAssets: 115,
    attentionAssets: 8,
    failingAssets: 1,
    healthyIntents: 10,
    driftedIntents: 2,
    failedIntents: 0,
    servicesHealthy: 13,
    servicesAttention: 3,
  };

  const asset = (name, type, extra = {}) => ({
    id: name,
    name,
    type,
    version: "1842",
    health: "healthy",
    displayStatus: "Healthy",
    summary: "",
    status: "Healthy",
    dependsOn: [],
    quickFacts: [],
    outputs: {},
    references: [],
    ...extra,
  });

  const compute = (name, extra = {}) =>
    asset(name, "Compute", {
      quickFacts: [
        { label: "Image", value: "ghcr.io/acme/" + name + ":1.14.2" },
        { label: "Replicas", value: "3/3" },
      ],
      outputs: { service: name, endpoint: name + ".acme.example" },
      ...extra,
    });


  const revisionHash = (name, n) => {
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) {
      h = Math.imul(h ^ name.charCodeAt(i), 16777619);
    }
    return (
      (h >>> 0).toString(16).padStart(8, "0") +
      n.toString(16).padStart(8, "0") +
      "4f2a9c1e8b7d"
    );
  };

  const resourceMeta = (base, asset) => {
    const runtime = String(base.labels.runtime || "aws");
    const type = String(asset.type || "Compute");
    const region = String(base.labels.region || "eu-west-1");
    let provider = "aws";
    let resourceType = "";
    let physicalId = `${base.name}-${asset.name}`;
    let location = region;
    if (runtime === "gcp") {
      provider = "gcp";
      location = region;
      resourceType = {
        Compute: "run.googleapis.com/Service",
        LoadBalancer: "compute.googleapis.com/ForwardingRule",
        Config: "secretmanager.googleapis.com/Secret",
        Secret: "secretmanager.googleapis.com/Secret",
        Volume: "file.googleapis.com/FileShare",
        ObjectStore: "storage.googleapis.com/Bucket",
        Observability: "logging.googleapis.com/LogSink",
        Probe: "monitoring.googleapis.com/UptimeCheck",
      }[type] || "run.googleapis.com/Service";
      physicalId = `projects/acme-prod/locations/${region}/services/${asset.name}`;
    } else if (runtime === "kubernetes") {
      provider = "kubernetes";
      location = `acme-${base.name}`;
      resourceType = {
        Compute: "Deployment",
        LoadBalancer: "Service",
        Config: "ConfigMap",
        Secret: "Secret",
        Volume: "PersistentVolumeClaim",
        ObjectStore: "ObjectBucketClaim",
        Observability: "DaemonSet",
        Probe: "CronJob",
      }[type] || "Deployment";
      physicalId = `${location}/${asset.name}`;
    } else {
      resourceType = {
        Compute: "AWS::ECS::Service",
        LoadBalancer: "AWS::ElasticLoadBalancingV2::LoadBalancer",
        Config: "AWS::SSM::Parameter",
        Secret: "AWS::SecretsManager::Secret",
        Volume: "AWS::EFS::FileSystem",
        ObjectStore: "AWS::S3::Bucket",
        Observability: "AWS::Logs::LogGroup",
        Probe: "AWS::CloudWatch::Alarm",
      }[type] || "AWS::ECS::Service";
      physicalId = {
        Compute: `arn:aws:ecs:${region}:123456789012:service/acme/${asset.name}`,
        LoadBalancer: `arn:aws:elasticloadbalancing:${region}:123456789012:loadbalancer/app/${asset.name}/1a2b3c`,
        Config: `arn:aws:ssm:${region}:123456789012:parameter/acme/${base.name}/${asset.name}`,
        Secret: `arn:aws:secretsmanager:${region}:123456789012:secret:${asset.name}`,
        Volume: `fs-${asset.name.replace(/[^a-z0-9]/g, "").slice(0, 12)}`,
        ObjectStore: `s3://acme-${base.name}-${asset.name}`,
        Observability: `arn:aws:logs:${region}:123456789012:log-group:/aws/${base.name}/${asset.name}`,
        Probe: `arn:aws:cloudwatch:${region}:123456789012:alarm:${asset.name}`,
      }[type] || `arn:aws:${region}:123456789012:resource/${asset.name}`;
    }
    return {
      tier: "application",
      provider,
      resourceType,
      physicalId,
      location,
    };
  };

  const buildTopology = (base, intents) => {
    const partitionID = `partition:${base.name}`;
    const nodes = [{
      id: partitionID,
      label: base.name,
      kind: "partition",
      status: "healthy",
      displayStatus: "Partition",
      health: "healthy",
      level: 0,
      description: "Guardian partition",
      meta: {
        deletionPolicy: String(base.deletionPolicy || "orphan"),
        reconciliation: String(base.reconciliation || "auto"),
      },
    }];
    const edges = [];

    intents.forEach((intent) => {
      const intentID = `intent:${intent.name}`;
      nodes.push({
        id: intentID,
        label: intent.name,
        kind: "intent",
        parentID: partitionID,
        intent: intent.name,
        status: intent.health,
        displayStatus: intent.displayStatus,
        health: intent.health,
        level: 1,
        description: intent.summary,
        meta: {
          target: String(intent.targetSummary || ""),
          locked: "false",
        },
      });
      edges.push({ from: partitionID, to: intentID, kind: "contains" });

      const byName = new Map(intent.assets.map((item) => [item.name, item]));
      intent.assets.forEach((item) => {
        const assetID = `asset:${intent.name}:${item.name}`;
        const meta = resourceMeta(base, item);
        nodes.push({
          id: assetID,
          label: item.name,
          kind: "asset",
          parentID: intentID,
          intent: intent.name,
          asset: item.name,
          assetType: item.type,
          status: item.status || item.health,
          displayStatus: item.displayStatus,
          health: item.health,
          level: 2,
          description: item.summary || `${item.type} asset`,
          meta,
        });
        edges.push({ from: intentID, to: assetID, kind: "contains" });
        (item.dependsOn || []).forEach((dep) => {
          if (!byName.has(dep)) return;
          edges.push({
            from: `asset:${intent.name}:${dep}`,
            to: assetID,
            kind: "dependsOn",
          });
        });
      });

      const runtime = intent.assets.find((item) => item.type === "Compute");
      const traffic = intent.assets.find((item) => item.type === "LoadBalancer");
      if (runtime && traffic) {
        edges.push({
          from: `asset:${intent.name}:${traffic.name}`,
          to: `asset:${intent.name}:${runtime.name}`,
          kind: "routesTo",
          label: "TCP",
        });
      }
    });

    return { partition: base.name, nodes, edges };
  };

  const detailFor = (name) => {
    const base = partitions.find((p) => p.name === name) || partitions[0];
    const intentsByName = {
      checkout: [
        {
          name: "checkout-api",
          summary: "Public checkout API behind the edge load balancer.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "aws-pusher · eu-west-1",
          lastDeployment: { createdAt: iso(38), revision: "1842", status: "applied" },
          assets: [
            compute("checkout-api", { outputs: { service: "checkout-api", url: "https://checkout.acme.example" } }),
            asset("checkout-lb", "LoadBalancer", { quickFacts: [{ label: "Scheme", value: "internet-facing" }, { label: "Port", value: "443" }], dependsOn: ["checkout-api"] }),
            asset("checkout-config", "Config", { quickFacts: [{ label: "Entries", value: "12" }] }),
            asset("checkout-db", "Secret", { quickFacts: [{ label: "Keys", value: "3" }] }),
          ],
        },
        {
          name: "checkout-worker",
          summary: "Async order finalizer consuming the checkout queue.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "aws-pusher · eu-west-1",
          lastDeployment: { createdAt: iso(112), revision: "1839", status: "applied" },
          assets: [compute("checkout-worker"), asset("checkout-queue", "ObjectStore", { quickFacts: [{ label: "Class", value: "standard" }] })],
        },
        {
          name: "checkout-cache",
          summary: "Predictive query cache for checkout lookups.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "aws-pusher · eu-west-1",
          assets: [compute("checkout-cache"), asset("checkout-redis", "Volume", { quickFacts: [{ label: "Size", value: "64Gi" }] })],
        },
        {
          name: "checkout-observability",
          summary: "OTLP collector and SLO prober for checkout.",
          health: "attention",
          displayStatus: "Attention",
          targetSummary: "aws-pusher · eu-west-1",
          assets: [
            asset("checkout-otel", "Observability", { health: "attention", displayStatus: "Attention", status: "Attention", summary: "One collector replica is lagging by 42s." }),
            asset("checkout-probe", "Probe", { quickFacts: [{ label: "Mode", value: "synthetic journey" }] }),
          ],
        },
      ],
      catalog: [
        {
          name: "catalog-api",
          summary: "Read API for product and variant data.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "aws-pusher · eu-west-1",
          lastDeployment: { createdAt: iso(94), revision: "1841", status: "applied" },
          assets: [compute("catalog-api"), asset("catalog-lb", "LoadBalancer", { dependsOn: ["catalog-api"] }), asset("catalog-config", "Config")],
        },
        {
          name: "catalog-indexer",
          summary: "Background index builder for search.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "aws-pusher · eu-west-1",
          assets: [compute("catalog-indexer"), asset("catalog-index", "Volume", { quickFacts: [{ label: "Size", value: "128Gi" }] })],
        },
        {
          name: "catalog-search",
          summary: "Search service with predictive prefetch.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "aws-pusher · eu-west-1",
          assets: [compute("catalog-search"), asset("catalog-search-cache", "Config")],
        },
      ],
      payments: [
        {
          name: "payments-api",
          summary: "Payment authorization and capture.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "gcp-pusher · europe-west1",
          lastDeployment: { createdAt: iso(142), revision: "1837", status: "applied" },
          assets: [compute("payments-api"), asset("payments-lb", "LoadBalancer", { dependsOn: ["payments-api"] }), asset("payments-secret", "Secret")],
        },
        {
          name: "payments-worker",
          summary: "Settlement worker; drifted from revision 1842.",
          health: "drifted",
          displayStatus: "Drifted",
          targetSummary: "gcp-pusher · europe-west1",
          assets: [
            compute("payments-worker", {
              health: "drifted",
              displayStatus: "Drifted",
              status: "Drifted",
              summary: "Observed image 1.13.9 differs from desired 1.14.2.",
              observedHealth: { status: "unhealthy", summary: "image drift: desired 1.14.2, observed 1.13.9" },
            }),
            asset("payments-queue", "ObjectStore"),
          ],
        },
        {
          name: "payments-ledger",
          summary: "Append-only ledger archive.",
          health: "healthy",
          displayStatus: "Healthy",
          targetSummary: "gcp-pusher · europe-west1",
          assets: [asset("payments-ledger", "ObjectStore", { quickFacts: [{ label: "Retention", value: "7y" }] }), asset("payments-ledger-cmk", "Secret")],
        },
      ],
      edge: [
        {
          name: "edge-lb",
          summary: "L4 TCP proxy and route registry.",
          health: "attention",
          displayStatus: "Attention",
          targetSummary: "k8s-pusher · global",
          assets: [
            compute("edge-lb", { quickFacts: [{ label: "Routes", value: "14" }, { label: "Protocol", value: "TCP" }] }),
            asset("edge-route", "LoadBalancer", {
              health: "failing",
              displayStatus: "Failing",
              status: "Failing",
              summary: "Route 443/checkout-api has no healthy upstream.",
              quickFacts: [{ label: "Listener", value: ":443" }, { label: "Upstream", value: "checkout-api" }],
            }),
          ],
        },
        {
          name: "edge-observability",
          summary: "Connection metrics and route probes.",
          health: "attention",
          displayStatus: "Attention",
          targetSummary: "k8s-pusher · global",
          assets: [asset("edge-probe", "Probe", { health: "attention", displayStatus: "Attention", status: "Attention", summary: "One route probe is flapping." }), asset("edge-metrics", "Observability")],
        },
      ],
    };

    const intents = intentsByName[name] || intentsByName.checkout;
    const healthy = intents.reduce((n, i) => n + i.assets.filter((a) => a.health === "healthy").length, 0);
    const attention = intents.reduce((n, i) => n + i.assets.filter((a) => a.health === "attention" || a.health === "drifted").length, 0);
    const failing = intents.reduce((n, i) => n + i.assets.filter((a) => a.health === "failing").length, 0);

    return {
      generatedAt: iso(0),
      partition: {
        manifest: {
          apiVersion: "guardian.strata.io/v1",
          kind: "Partition",
          metadata: { name: base.name, labels: base.labels },
          spec: {
            enabled: true,
            deletionPolicy: base.deletionPolicy,
            reconciliation: { mode: base.reconciliation, interval: "2m" },
            labels: base.labels,
            sets: base.name === "checkout"
              ? ["payments"]
              : base.name === "catalog"
                ? ["commerce"]
                : base.name === "payments"
                  ? ["payments"]
                  : ["edge"],
          },
        },
        manifestVersionID: "sha256:9f2c4e1a",
        state: { partition: base.name, status: base.status, errors: base.errors || [] },
      },
      health: {
        status: base.status,
        displayStatus: base.displayStatus,
        summary:
          base.health === "healthy"
            ? "All assets match the applied revision and report healthy."
            : base.health === "attention"
              ? "One intent drifted from its applied revision; Guardian will reconcile on the next interval."
              : "A route has no healthy upstream. Traffic is served by the fallback pool.",
        healthy,
        attention,
        failing,
        pending: 0,
        locked: 0,
        services: intents.flatMap((intent) =>
          intent.assets.slice(0, 1).map((a) => ({
            id: `${intent.name}/${a.name}`,
            intent: intent.name,
            asset: a.name,
            type: a.type,
            status: a.status,
            displayStatus: a.displayStatus,
            summary: a.summary,
            target: intent.targetSummary,
            taskActive: false,
            taskTimedOut: false,
            replicas: 3,
            lastUpdatedAt: iso(2),
          }))
        ),
      },
      intents: intents.map((intent) => ({
        name: intent.name,
        manifest: {
          apiVersion: "guardian.strata.io/v1",
          kind: "Intent",
          metadata: { name: intent.name, labels: base.labels },
          spec: {
            intentType: "standard",
            implementation: "native",
            targetPusher: intent.targetSummary.split(" · ")[0],
            locked: false,
            assets: intent.assets.map((a) => ({ name: a.name, type: a.type })),
          },
        },
        manifestVersionID: "sha256:c18a0e42",
        state: {
          timestamps: {
            lastCheckAt: iso(0.4),
            lastApplyAt: iso(intent.lastDeployment ? 38 : 0.4),
            lastDiffAt: iso(0.4),
            lastQueuedAt: iso(0.4),
          },
        },
        status: intent.health === "healthy" ? "healthy" : "attention",
        displayStatus: intent.displayStatus,
        health: intent.health,
        summary: intent.summary,
        targetSummary: intent.targetSummary,
        joined: [],
        locked: false,
        outputs: {},
        assets: intent.assets,
        lastDeployment: intent.lastDeployment,
        lastUpdatedAt: iso(2),
      })),
      topology: buildTopology(base, intents),
      recentEvents: [
        { seq: 4, at: iso(2), kind: "reconcile", actor: "guardian", message: `${base.name} reconciled to revision 1842.` },
        { seq: 3, at: iso(38), kind: "deploy", actor: "operator", message: "Applied checkout-api revision 1842." },
        { seq: 2, at: iso(61), kind: "drift", actor: "guardian", message: "payments-worker image drift detected." },
        { seq: 1, at: iso(142), kind: "deploy", actor: "operator", message: "Applied payments-api revision 1837." },
      ],
      assignments: {
        repos: [
          {
            name: "acme-platform",
            source: "https://github.com/acme/platform",
            branch: "main",
            commit: "4a7c2e1",
            lastSyncedAt: iso(4),
            partitionPath: `/partitions/${base.name}`,
            sourcePath: "deploy/" + base.name,
            monofsPath: `/guardian/partitions/${base.name}`,
            payloadPath: `/guardian/payloads/${base.name}`,
            configPath: `/guardian/partitions/${base.name}/partition.yaml`,
          },
        ],
        pushers: [{ name: base.labels.runtime === "gcp" ? "gcp-pusher" : base.labels.runtime === "kubernetes" ? "k8s-pusher" : "aws-pusher", registered: true, healthy: true }],
        warnings: [],
      },
    };
  };

  const details = new Map(partitions.map((p) => [p.name, detailFor(p.name)]));

  const healthOf = (intent) =>
    intent.health === "failing" ? "failing"
      : intent.health === "attention" || intent.health === "drifted" ? "attention"
        : "healthy";

  const deploymentFor = (intent, index, older = false) => {
    const minutes = older ? 310 + index * 47 : 8 + index * 31;
    const revision = revisionHash(intent.name, older ? 1837 - index * 3 : 1842 - index * 3);
    const health = healthOf(intent);
    const version = older ? (intent.name === "payments-worker" ? "1.13.9" : "1.14.1") : "1.14.2";
    return {
      deploymentRevision: revision,
      intent: intent.name,
      createdAt: iso(minutes),
      target: intent.targetSummary,
      taskIDs: [`task-${older ? "old" : "new"}-${index + 1}-${revision.slice(0, 6)}`],
      changedAssets: intent.assets.map((item) => item.name),
      outputs: Object.assign({}, ...intent.assets.map((item) => item.outputs || {})),
      status: health,
      displayStatus: health === "attention" ? "Attention" : health === "failing" ? "Failing" : "Healthy",
      assets: intent.assets.map((item) => ({
        asset: item.name,
        version,
        status: item.health === "failing" ? "failing" : item.health === "attention" || item.health === "drifted" ? "attention" : "healthy",
        displayStatus: item.displayStatus,
        summary: item.summary || `Applied ${item.type} ${item.name}`,
        outputs: item.outputs || {},
        logs: [
          { level: "info", message: `apply ${item.type} ${item.name} · revision ${revision.slice(0, 8)}` },
          ...(item.health === "attention" || item.health === "failing"
            ? [{ level: "warn", message: item.summary || "asset needs attention" }]
            : []),
        ],
      })),
    };
  };

  const historyFor = (detail) => {
    const deployments = detail.intents
      .flatMap((intent, index) => [deploymentFor(intent, index, false), deploymentFor(intent, index, true)])
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const events = deployments.map((deployment, index) => ({
      kind: "deploy",
      timestamp: deployment.createdAt,
      intent: deployment.intent,
      status: deployment.status,
      displayStatus: deployment.displayStatus,
      title: "Deployment applied",
      message: `Revision ${deployment.deploymentRevision.slice(0, 8)} applied to ${deployment.target}.`,
      deploymentRevision: deployment.deploymentRevision,
      taskID: deployment.taskIDs[0],
      details: { changedAssets: String(deployment.changedAssets.length) },
    }));

    const worker = detail.intents.find((intent) => intent.name === "checkout-worker");
    if (worker) {
      events.push({
        kind: "rollback",
        timestamp: iso(182),
        intent: worker.name,
        status: "attention",
        displayStatus: "Rolled back",
        title: "Rollback completed",
        message: "image pull backoff on 2/3 replicas; restored the previous known-good revision.",
        deploymentRevision: revisionHash(worker.name, 1836),
        taskID: "task-rollback-1",
      });
    }

    const drifted = detail.intents.find((intent) => intent.health === "drifted");
    if (drifted) {
      events.push({
        kind: "drift",
        timestamp: iso(26),
        intent: drifted.name,
        status: "attention",
        displayStatus: "Drifted",
        title: "Drift detected",
        message: "Observed image differs from the applied revision; reconcile queued.",
        deploymentRevision: drifted.lastDeployment?.revision || "",
        taskID: "task-drift-1",
      });
    }

    const attention = detail.intents.flatMap((intent) => intent.assets).find((item) => item.health === "attention");
    if (attention) {
      events.push({
        kind: "health",
        timestamp: iso(14),
        intent: attention.name,
        asset: attention.name,
        status: "attention",
        displayStatus: "Attention",
        title: "Asset health changed",
        message: attention.summary || `${attention.name} is reporting attention.`,
        taskID: "task-health-1",
      });
    }

    events.push({
      kind: "reconcile",
      timestamp: iso(1),
      intent: "",
      status: "healthy",
      displayStatus: "Reconciled",
      title: "Reconcile completed",
      message: `Partition ${detail.partition.manifest.metadata.name} converged against the desired state.`,
      taskID: "task-reconcile-1",
    });

    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return { generatedAt: iso(0), deployments, events };
  };

  const assetsForRollout = (intent, version) =>
    intent.assets.map((item, index) => ({
      name: item.name,
      type: item.type,
      version,
      change: index === 0 ? "updated" : index === 1 ? "added" : "unchanged",
    }));

  const rolloutsFor = (detail) => {
    const rollouts = [];
    detail.intents.forEach((intent, index) => {
      const currentMinutes = 38 + index * 22;
      const health = healthOf(intent);
      const currentRevision = revisionHash(intent.name, 1842 + index);
      const previousRevision = revisionHash(intent.name, 1837 + index);
      const olderRevision = revisionHash(intent.name, 1831 + index);

      rollouts.push({
        deploymentRevision: currentRevision,
        intent: intent.name,
        createdAt: iso(currentMinutes),
        appliedAt: iso(Math.max(0.4, currentMinutes - 1.5)),
        statusSince: iso(Math.max(0.2, currentMinutes - 1.5)),
        lastQueuedAt: iso(currentMinutes + 0.2),
        lastDiffAt: iso(currentMinutes - 1),
        lastCheckAt: iso(0.4),
        target: intent.targetSummary,
        taskIDs: [`task-current-${index + 1}`],
        current: true,
        healthStatus: health,
        healthText: health === "attention" ? "Degraded" : health === "failing" ? "Failed" : "Healthy",
        healthSummary: health === "healthy" ? "All assets report healthy." : intent.summary,
        summary: `Rolled out ${intent.assets.length} assets.`,
        assets: assetsForRollout(intent, "1.14.2"),
      });

      rollouts.push({
        deploymentRevision: previousRevision,
        intent: intent.name,
        createdAt: iso(currentMinutes + 360 + index * 40),
        appliedAt: iso(currentMinutes + 361 + index * 40),
        target: intent.targetSummary,
        taskIDs: [`task-previous-${index + 1}`],
        healthStatus: "healthy",
        healthText: "Healthy",
        healthSummary: "Superseded by the current revision.",
        summary: "Previous stable revision.",
        assets: assetsForRollout(intent, "1.14.1").map((item) => ({ ...item, change: "unchanged" })),
      });

      rollouts.push({
        deploymentRevision: intent.name === "checkout-worker" ? olderRevision : olderRevision,
        intent: intent.name,
        createdAt: iso(currentMinutes + 1800 + index * 80),
        appliedAt: iso(currentMinutes + 1801 + index * 80),
        target: intent.targetSummary,
        taskIDs: [`task-old-${index + 1}`],
        healthStatus: "healthy",
        healthText: "Healthy",
        summary: "Older revision retained for rollback.",
        assets: assetsForRollout(intent, "1.13.9").map((item) => ({ ...item, change: "unchanged" })),
      });

      if (intent.name === "checkout-worker") {
        rollouts.push({
          deploymentRevision: revisionHash(intent.name, 1836),
          intent: intent.name,
          createdAt: iso(182),
          appliedAt: iso(176),
          target: intent.targetSummary,
          taskIDs: ["task-rollback-1"],
          rollback: true,
          rollbackTo: previousRevision,
          rollbackReason: "image pull backoff on 2/3 replicas",
          healthStatus: "failing",
          healthText: "Failed",
          healthSummary: "Two of three replicas failed to pull ghcr.io/acme/checkout-worker:1.14.2.",
          summary: "Rolled back to the previous known-good revision.",
          assets: assetsForRollout(intent, "1.14.2").map((item) => ({ ...item, change: "refreshed" })),
        });
      }
    });
    return { generatedAt: iso(0), rollouts };
  };

  const histories = new Map([...details].map(([name, detail]) => [name, historyFor(detail)]));

  const supplyChainPolicy = {
    version: 7,
    mode: "enforce",
    require: { sbom: true, signature: true, provenance: true },
    vulnerabilities: {
      maxSeverity: "high",
      ignoreUnfixed: false,
      allow: [
        { cve: "CVE-2026-4821", reason: "Not reachable in the checkout runtime path", expires: "2027-01-31", approvedBy: "operator" },
      ],
    },
    secrets: { blockOnFind: true },
  };
  const supplyChainAttestation = {
    version: 1,
    tenant: "default",
    repo: "ghcr.io/acme/checkout-api",
    digest: "sha256:4a7c2e19f0d4b8c3a6e1d2f7b9c0e4a8d6f1b2c3",
    sbom: { digest: "sha256:91ce", format: "spdx-json" },
    scan: {
      imageDigest: "sha256:4a7c2e19f0d4b8c3a6e1d2f7b9c0e4a8d6f1b2c3",
      vulnerabilities: [
        { id: "CVE-2026-4821", severity: "medium", package: "libcurl", installedVersion: "8.10.1", fixedVersion: "8.11.0" },
        { id: "CVE-2026-1190", severity: "low", package: "zlib", installedVersion: "1.3.1", fixedVersion: "1.3.2" },
      ],
    },
    signature: "cosign://sha256:2f7a19",
    provenance: "slsa-v1",
    decision: { mode: "enforce", result: "pass", reasons: ["signature verified", "SBOM digest match"], blocked: [], waived: ["CVE-2026-4821"] },
    createdAt: iso(12),
  };
  const featureFlags = [
    { key: "checkout_new_payment_flow", description: "Route checkout requests through the new payment authorization path.", defaultVariant: "off", variants: { off: false, on: true }, version: 4, rollout: { variant: "on", percentage: 25, stickiness: { attribute: "session_id", salt: "checkout-v4" } }, onError: "off", targeting: [{ attribute: "partition", operator: "in", values: ["checkout"], variant: "on" }] },
    { key: "catalog_incremental_index", description: "Stream catalog updates into the search index incrementally.", defaultVariant: "on", variants: { off: "disabled", on: "enabled" }, version: 2 },
    { key: "edge_canary_routes", description: "Enable canary upstream weight on Edge routes.", defaultVariant: "off", variants: { off: false, on: true }, version: 1, killSwitch: false },
  ];
  const guardianRollouts = [
    { deploymentRevision: "r-4a7c2e19", intent: "checkout-api", createdAt: iso(180), appliedAt: iso(174), target: "aws-pusher · eu-west-1", healthStatus: "healthy", healthText: "Healthy", summary: "Canary 25% → 100% completed with SLO gate green.", assets: [{ name: "checkout-api", type: "Compute", version: "1.14.2", change: "updated" }, { name: "checkout-db", type: "SQLDatabase", version: "r-4a7c2e19", change: "unchanged" }] },
    { deploymentRevision: "r-8841bb02", intent: "checkout-worker", createdAt: iso(302), appliedAt: iso(298), target: "gcp-pusher · europe-west1", healthStatus: "healthy", healthText: "Healthy", summary: "Rolling update completed.", assets: [{ name: "checkout-worker", type: "Compute", version: "1.14.2", change: "updated" }] },
  ];
  const rolloutsByPartition = new Map([...details].map(([name, detail]) => [name, rolloutsFor(detail)]));

  const routes = new Map([
    ["/api/overview", () => ({ generatedAt: iso(0), summary, partitions })],
    ["/api/catalog", () => ({
      assets: [],
      intents: [],
      pushers: ["aws-pusher", "gcp-pusher", "k8s-pusher"],
      assetTypes: [
        { type: "Compute", title: "Compute", description: "A container workload", category: "Compute", icon: "▣", template: { image: "nginx:latest", replicas: 1 }, fields: [{ path: "image", title: "Image", description: "Container image", control: "text" }, { path: "replicas", title: "Replicas", description: "Desired replica count", control: "number" }] },
        { type: "LoadBalancer", title: "Load Balancer", description: "A TCP listener and upstream", category: "Network", icon: "⇄", template: { port: 443, protocol: "TCP" }, fields: [{ path: "port", title: "Port", description: "Listener port", control: "number" }, { path: "protocol", title: "Protocol", description: "L4 protocol", control: "text" }] },
        { type: "Config", title: "Config", description: "A configuration file", category: "Config", icon: "⚙", template: { data: {} }, fields: [] },
        { type: "Secret", title: "Secret", description: "A sensitive value reference", category: "Config", icon: "⬡", template: { secretRef: "" }, fields: [] },
        { type: "Volume", title: "Volume", description: "Persistent storage", category: "Storage", icon: "▤", template: { size: "10Gi" }, fields: [{ path: "size", title: "Size", description: "Volume size", control: "text" }] },
        { type: "ObjectStore", title: "Object Store", description: "A bucket or object store", category: "Storage", icon: "▥", template: {}, fields: [] },
        { type: "Observability", title: "Observability", description: "OTLP collector or exporter", category: "Operations", icon: "◉", template: {}, fields: [] },
        { type: "Probe", title: "Probe", description: "A synthetic or shallow check", category: "Operations", icon: "◎", template: { type: "http", interval: "30s" }, fields: [] },
      ],
    })],
    ["/api/pushers", () => ({ pushers: [
      { name: "aws-pusher", kind: "aws", healthy: true, lastHeartbeat: iso(0), observedApiUrl: "http://aws-pusher:9191", account: "123456789012", region: "eu-west-1", description: "Production AWS pusher" },
      { name: "gcp-pusher", kind: "gcp", healthy: true, lastHeartbeat: iso(1), observedApiUrl: "http://gcp-pusher:9191", account: "acme-prod", region: "europe-west1", description: "Production GCP pusher" },
      { name: "k8s-pusher", kind: "k8s", healthy: true, lastHeartbeat: iso(0), observedApiUrl: "http://k8s-pusher:9191", account: "kind-strata", region: "local", description: "Local kind pusher" },
    ] })],
    ["/api/repos", () => ({ repos: [
      { name: "acme-platform", source: "https://github.com/acme/platform", sourceType: "git", branch: "main", commit: "4a7c2e1", lastSyncedAt: iso(4), managed: true, pusher: "aws-pusher", bindings: [{ partition: "checkout", path: "/partitions/checkout/payloads/aws" }, { partition: "payments", path: "/partitions/payments/payloads/aws" }] },
    ] })],
    ["/api/sets", () => ({
      ungrouped: 0,
      sets: [
        {
          id: "production",
          name: "Production",
          description: "Customer-facing production workloads across AWS, GCP, and the edge.",
          partitions: [],
          partitionCount: 4,
          childCount: 3,
          pinned: true,
          labels: { scope: "prod", cloud: "multi" },
          createdAt: iso(43200),
          updatedAt: iso(2),
        },
        {
          id: "payments",
          name: "Payments",
          description: "Checkout, authorization, and settlement.",
          parentId: "production",
          partitions: ["checkout", "payments"],
          partitionCount: 2,
          pinned: false,
          labels: { domain: "payments" },
          createdAt: iso(28800),
          updatedAt: iso(6),
        },
        {
          id: "commerce",
          name: "Commerce",
          description: "Catalog and storefront services.",
          parentId: "production",
          partitions: ["catalog"],
          partitionCount: 1,
          pinned: false,
          labels: { domain: "commerce" },
          createdAt: iso(20160),
          updatedAt: iso(14),
        },
        {
          id: "edge",
          name: "Edge",
          description: "L4 routing, upstreams, and route probes.",
          parentId: "production",
          partitions: ["edge"],
          partitionCount: 1,
          pinned: false,
          labels: { domain: "platform" },
          createdAt: iso(15120),
          updatedAt: iso(1),
        },
      ],
    })],
    ["/api/scans", () => ({ scans: [] })],
    ["/api/supplychain/policy", () => supplyChainPolicy],
    ["/api/flags", () => ({ enabled: true, tenant: "default", partition: new URL(location.href).searchParams.get("partition") || "checkout", version: 7, generatedAt: iso(0), flags: featureFlags })],
    ["/api/rollouts", () => ({ generatedAt: iso(0), rollouts: guardianRollouts })],
    ["/api/traffic/loadbalancers", () => ({ loadbalancers: [] })],
    ["/api/display-profiles", () => ({ profiles: [{ id: "canonical", name: "Canonical labels" }] })],
    ["/api/display-profiles/effective", () => ({ profile: "canonical" })],
    ["/api/aws/unmanaged", () => ({ stacks: [] })],
  ]);

  function json(body, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  }

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function mockFetch(input, init) {
    const raw = input instanceof Request ? input.url : String(input);
    let url;
    try {
      url = new URL(raw, location.href);
    } catch {
      return realFetch(input, init);
    }
    const path = url.pathname;
    if (!path.startsWith("/api/")) return realFetch(input, init);

    if (init?.signal?.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    await delay(55 + Math.round(Math.random() * 80));

    const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    const partitionMatch = path.match(/^\/api\/partitions\/([^/]+)(?:\/(.*))?$/);

    if (partitionMatch) {
      const name = decodeURIComponent(partitionMatch[1]);
      const suffix = partitionMatch[2] || "";
      const detail = details.get(name);
      if (!detail) return json({ error: "partition not found" }, 404);
      if (method === "GET" && suffix === "") return json(detail);
      if (suffix === "history") return json(histories.get(name) || { generatedAt: iso(0), deployments: [], events: [] });
      if (suffix === "rollouts") return json(rolloutsByPartition.get(name) || { generatedAt: iso(0), rollouts: [] });
      if (suffix === "reconcile" && method === "POST") return json({ status: "queued" });
      if (suffix === "validate" && method === "POST") return json({ valid: true, errors: [], warnings: [] });
      if (suffix === "bundle" && method === "POST") return json({ status: "ok", revision: "1843" });
      return json({ status: "ok" });
    }

    if (path === "/api/supplychain/attestations" && method === "GET") return json(supplyChainAttestation);
    if (path === "/api/supplychain/waivers" && method === "POST") return json({ status: "ok", policy: supplyChainPolicy });
    if (path === "/api/traffic/actions" && method === "POST") return json({ status: "queued" });
    if (path === "/api/flags" && method === "GET") return json({ enabled: true, tenant: "default", partition: url.searchParams.get("partition") || "checkout", version: 7, generatedAt: iso(0), flags: featureFlags });
    if (path === "/api/rollouts" && method === "GET") return json({ generatedAt: iso(0), rollouts: guardianRollouts });

    const route = routes.get(path);
    if (route) return json(route());

    if (path === "/api/partitions") return json({ partitions });
    return json({});
  }

  window.fetch = function demoFetch(input, init) {
    return mockFetch(input, init).catch((err) => {
      if (err && (err.name === "AbortError" || err.code === 20)) throw err;
      return json({ error: "Demo mock API does not handle this request." });
    });
  };
})();
