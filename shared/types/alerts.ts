/** A condition within an alert policy that triggers when criteria are met. */
export interface AlertCondition {
  /** Human-readable name for this condition. */
  displayName: string;
  /** Full resource name of the condition. */
  name: string;
  /** Threshold-based condition that fires when a metric crosses a value. */
  conditionThreshold?: {
    /** Monitoring filter expression selecting the metric. */
    filter: string;
    /** Comparison operator (e.g., "COMPARISON_GT", "COMPARISON_LT"). */
    comparison: string;
    /** The threshold value that triggers the alert. */
    thresholdValue: number;
    /** Duration the condition must hold before firing (e.g., "60s"). */
    duration: string;
  };
  /** Absence-based condition that fires when a metric stops reporting. */
  conditionAbsent?: {
    /** Monitoring filter expression selecting the metric to watch. */
    filter: string;
    /** Duration of absence before the condition fires (e.g., "300s"). */
    duration: string;
  };
}

/** A Cloud Monitoring alert policy defining conditions and notification rules. */
export interface AlertPolicy {
  /** Full resource name of the alert policy. */
  name: string;
  /** Human-readable display name for the policy. */
  displayName: string;
  /** Whether the policy is currently enabled and actively evaluating. */
  enabled: { value: boolean };
  /** List of conditions that must be met to trigger the alert. */
  conditions: AlertCondition[];
  /** Logic combiner for multiple conditions (e.g., "OR", "AND"). */
  combiner: string;
  /** Record of when and by whom the policy was created. */
  creationRecord?: {
    /** ISO 8601 timestamp of the creation. */
    mutateTime: string;
    /** Identity of the creator. */
    mutatedBy: string;
  };
  /** Record of the most recent modification to the policy. */
  mutationRecord?: {
    /** ISO 8601 timestamp of the last modification. */
    mutateTime: string;
    /** Identity of the last modifier. */
    mutatedBy: string;
  };
}

/** An active or resolved incident created when an alert policy fires. */
export interface Incident {
  /** Full resource name of the incident. */
  name: string;
  /** Current state of the incident (e.g., "OPEN", "CLOSED"). */
  state: string;
  /** ISO 8601 timestamp when the incident was opened. */
  startedAt: string;
  /** ISO 8601 timestamp when the incident was resolved; absent if still open. */
  endedAt?: string;
  /** Resource name of the alert policy that created this incident. */
  policyName: string;
  /** Human-readable summary of the incident. */
  summary?: string;
  /** Resource name of the affected GCP resource. */
  resourceName?: string;
}
