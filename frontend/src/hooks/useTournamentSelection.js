import { useSearchParams } from "react-router-dom";
import { useResource } from "./useResource.js";

export function useTournamentSelection() {
  const tournaments = useResource("/api/tournaments");
  const [params, setParams] = useSearchParams();
  const id = params.get("tournament") || params.get("tournamentId") || "";
  const select = (value) => {
    const next = new URLSearchParams(params);
    next.delete("tournamentId");
    if (value) next.set("tournament", value);
    else next.delete("tournament");
    setParams(next);
  };
  return {
    tournaments,
    id,
    select,
    tournament: tournaments.data?.find((t) => t._id === id),
  };
}
