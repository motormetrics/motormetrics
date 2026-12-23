import type { ConnectorRecord } from "@web/lib/ev-charging";

/** The part of the stored row that says when a connector last changed. */
export interface PreviousConnectorState {
  evCpId: string;
  status: string;
  statusChangedAt: Date;
}

/**
 * When each connector in a fresh batch entered its current status, keyed by
 * `evCpId`: carried forward from the stored row while the status holds, and
 * the batch's own time for a connector that is new or has changed.
 */
export const resolveStatusChangedAt = (
  records: ConnectorRecord[],
  previous: Map<string, PreviousConnectorState>,
  observedAt: Date,
): Map<string, Date> =>
  new Map(
    records.map((record) => {
      const last = previous.get(record.evCpId);
      return [
        record.evCpId,
        last?.status === record.status ? last.statusChangedAt : observedAt,
      ];
    }),
  );
