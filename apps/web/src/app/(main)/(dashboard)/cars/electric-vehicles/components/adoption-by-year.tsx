import { Table } from "@heroui/react";
import { loadShareHistory } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-report";
import { partialYear } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-summary";

const formatCount = (value: number) => value.toLocaleString("en-SG");

/**
 * The electric share of new cars by year, newest first. Reads no search params,
 * so it is part of the static shell.
 */
export async function AdoptionByYear() {
  const history = await loadShareHistory();
  if (!history) {
    return null;
  }

  return (
    <Table variant="secondary">
      <Table.ScrollContainer>
        <Table.Content
          aria-label="Electric share of new cars by year"
          className="tabular-nums"
        >
          <Table.Header>
            <Table.Column isRowHeader>Year</Table.Column>
            <Table.Column className="text-right">Electric cars</Table.Column>
            <Table.Column className="text-right">All new cars</Table.Column>
            <Table.Column className="text-right">Share</Table.Column>
          </Table.Header>
          <Table.Body>
            {history.years.map((row) => {
              const months = partialYear(row);
              return (
                <Table.Row id={row.year} key={row.year}>
                  <Table.Cell>
                    <span className="font-semibold">{row.year}</span>
                    {months ? (
                      <span className="block text-muted text-xs">{months}</span>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    {formatCount(row.count)}
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    {formatCount(row.total)}
                  </Table.Cell>
                  <Table.Cell className="text-right font-semibold">
                    {row.share.toFixed(1)}%
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
