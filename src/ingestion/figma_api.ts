import axios, { AxiosInstance } from "axios";
import { getConfig } from "../config.js";
import type { FigmaNode } from "./normalize.js";

let client: AxiosInstance | null = null;

function getClient(): AxiosInstance {
  if (client) return client;
  const { figmaToken } = getConfig();
  client = axios.create({
    baseURL: "https://api.figma.com",
    headers: { "X-Figma-Token": figmaToken },
    timeout: 30_000,
  });
  return client;
}

/**
 * Fetch a specific node subtree from a Figma file.
 * Returns just the requested node, not the whole document.
 */
export async function fetchFigmaNode(fileKey: string, nodeId: string): Promise<FigmaNode> {
  const canonical = nodeId.replace(/-/g, ":");
  const { data } = await getClient().get(`/v1/files/${fileKey}/nodes`, {
    params: { ids: canonical },
  });
  const node = data?.nodes?.[canonical]?.document;
  if (!node) {
    throw new Error(`Figma node ${nodeId} not found in file ${fileKey}`);
  }
  return node as FigmaNode;
}

/**
 * Fetch the full document tree for a file (used when no node-id was supplied).
 */
export async function fetchFigmaFile(fileKey: string): Promise<FigmaNode> {
  const { data } = await getClient().get(`/v1/files/${fileKey}`);
  if (!data?.document) {
    throw new Error(`Figma file ${fileKey} returned no document`);
  }
  return data.document as FigmaNode;
}

/**
 * Request a rendered PNG of a node from Figma. Returns the temporary image URL.
 * The URL is short-lived (~30 minutes).
 */
export async function fetchFigmaImageUrl(
  fileKey: string,
  nodeId: string,
  options: { scale?: number; format?: "png" | "jpg" | "svg" } = {},
): Promise<string> {
  const canonical = nodeId.replace(/-/g, ":");
  const { data } = await getClient().get(`/v1/images/${fileKey}`, {
    params: {
      ids: canonical,
      scale: options.scale ?? 2,
      format: options.format ?? "png",
    },
  });
  const url = data?.images?.[canonical];
  if (!url) {
    throw new Error(`Figma did not return an image URL for node ${nodeId}`);
  }
  return url;
}
