import { isValidRoomId } from "@repo/board";
import { Whiteboard } from "../components/Whiteboard";

const DEFAULT_ROOM_ID = "demo";

interface HomeProps {
  searchParams: Promise<{ room?: string | string[] }>;
}

/** The room lives in the URL (/?room=demo), so sharing the link shares the room. */
export default async function Home({ searchParams }: HomeProps) {
  const { room } = await searchParams;
  const roomId = isValidRoomId(room) ? room : DEFAULT_ROOM_ID;
  return <Whiteboard roomId={roomId} />;
}
