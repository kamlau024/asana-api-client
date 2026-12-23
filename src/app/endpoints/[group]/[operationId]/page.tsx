import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EndpointView } from "@/components/endpoint/EndpointView";
import { allEndpoints, findEndpoint } from "@/lib/spec/load";
import { loadEndpoint } from "@/lib/spec/load-endpoint";

type Props = { params: Promise<{ group: string; operationId: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return allEndpoints.map((e) => ({ group: e.groupSlug, operationId: e.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const endpoint = findEndpoint((await params).operationId);
  return { title: endpoint?.label };
}

export default async function EndpointPage({ params }: Props) {
  const { group, operationId } = await params;
  if (findEndpoint(operationId)?.groupSlug !== group) notFound();
  // The key gives each endpoint fresh state, so nothing carries over between pages.
  return <EndpointView key={operationId} endpoint={await loadEndpoint(operationId)} />;
}
