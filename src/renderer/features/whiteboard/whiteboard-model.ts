import type { WhiteboardInput } from "../../types";

export type WhiteboardCreateInput = Pick<WhiteboardInput, "title" | "folder_path" | "project" | "canvas">;

export interface WhiteboardExternalContext {
  sourceCount: number;
  topicNames: string[];
}
