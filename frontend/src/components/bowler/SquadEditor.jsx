import { useState } from "react";

import { api } from "../../api.js";
import { useAction, useResource } from "../../hooks/index.js";
import { Dialog, Notice, Resource } from "../index.js";
import { idOf } from "../../utils.js";
import { SquadPicker } from "../SquadPicker.jsx";

export function SquadEditor({ registration, onClose, onSaved }) {
  const resource = useResource(
    `/api/tournaments/${registration.tournament._id}/squads/availability`,
  );
  const original = registration.assignedSquads.map(idOf);
  const [selected, setSelected] = useState(original);
  const action = useAction();
  return (
    <Dialog title="Change your squads" onClose={onClose}>
      <Notice message={action.message} />
      <p>
        Choose your new qualifying squads. Availability is checked when you
        save.
      </p>
      <Resource resource={resource}>
        <SquadPicker
          squads={resource.data?.squads}
          selected={selected}
          existing={original}
          onChange={setSelected}
          disabled={action.busy}
        />
        <button
          className="button"
          disabled={action.busy || !resource.data}
          onClick={() =>
            action.run(async () => {
              await api(`/api/registrations/${registration._id}/squads`, {
                method: "PUT",
                body: { assignedSquads: selected },
              });
              onSaved();
            })
          }
        >
          {action.busy ? "Saving…" : "Save squads"}
        </button>
      </Resource>
    </Dialog>
  );
}
