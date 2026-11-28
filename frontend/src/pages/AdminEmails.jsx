import { useState } from "react";

import { api } from "../api.js";
import { useAction, useResource } from "../hooks/index.js";
import {
  Dialog,
  Field,
  Notice,
  PageHeader,
  Resource,
} from "../components/index.js";

const defaultTemplate = {
  subject: "Your entry for {{tournamentName}}",
  htmlBody:
    "<h1>You’re on the list, {{bowlerName}}!</h1>\n<p>{{tournamentName}} · {{tournamentDate}}</p>\n<p>{{tournamentLocation}}</p>\n<p>Squads: {{squadsList}}</p>\n<p>Entry fee: ${{entryFee}}</p>\n<p>{{paymentInstructions}}</p>\n<p>Reference: {{registrationId}}</p>",
  textBody:
    "Hi {{bowlerName}},\nYour entry for {{tournamentName}} is received.\n{{tournamentDate}} · {{tournamentLocation}}\nSquads: {{squadsList}}\nEntry fee: ${{entryFee}}\n{{paymentInstructions}}\nReference: {{registrationId}}",
};
export function AdminEmails() {
  const resource = useResource("/api/email-templates");
  return (
    <>
      <PageHeader eyebrow="Email management" title="A great first impression.">
        Create the confirmation bowlers receive when they enter a tournament.
      </PageHeader>
      <Resource resource={resource}>
        {resource.data && (
          <EmailEditor
            template={
              resource.data.find(
                (t) => t.name === "registration-confirmation",
              ) || defaultTemplate
            }
          />
        )}
      </Resource>
    </>
  );
}
function EmailEditor({ template }) {
  const [form, setForm] = useState(template);
  const [preview, setPreview] = useState(null);
  const action = useAction();
  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault();
        action.run(
          () =>
            api("/api/email-templates/registration-confirmation", {
              method: "PUT",
              body: form,
            }),
          "Confirmation template saved.",
        );
      }}
    >
      <Notice message={action.message} />
      <fieldset disabled={action.busy}>
        <legend className="sr-only">Registration confirmation template</legend>
        <Field
          label="Subject"
          required
          maxLength="200"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
        />
        <div className="form-grid">
          <Field label="HTML email">
            <textarea
              className="code-input"
              rows="16"
              required
              maxLength="50000"
              value={form.htmlBody}
              onChange={(e) => setForm({ ...form, htmlBody: e.target.value })}
            />
          </Field>
          <Field label="Plain text version">
            <textarea
              className="code-input"
              rows="16"
              required
              maxLength="50000"
              value={form.textBody}
              onChange={(e) => setForm({ ...form, textBody: e.target.value })}
            />
          </Field>
        </div>
        <details className="panel subtle">
          <summary>Available template variables</summary>
          <div className="variable-list">
            {[
              "bowlerName",
              "tournamentName",
              "tournamentLocation",
              "tournamentDate",
              "entryFee",
              "squadsList",
              "paymentInstructions",
              "registrationId",
            ].map((v) => (
              <code key={v}>{`{{${v}}}`}</code>
            ))}
          </div>
        </details>
        <div className="actions">
          <button className="button">
            {action.busy ? "Working…" : "Save template"}
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={() =>
              action.run(async () =>
                setPreview(
                  await api("/api/email-templates/preview", {
                    method: "POST",
                    body: form,
                  }),
                ),
              )
            }
          >
            Preview with sample data
          </button>
        </div>
      </fieldset>
      {preview && (
        <Dialog title="Email preview" onClose={() => setPreview(null)}>
          <h3>{preview.subject}</h3>
          <iframe
            title="Registration email preview"
            sandbox=""
            srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>body{font:16px/1.6 system-ui;padding:24px;color:#152333}</style>${preview.htmlBody}`}
          />
          <details>
            <summary>Plain text</summary>
            <pre className="preserve-lines">{preview.textBody}</pre>
          </details>
        </Dialog>
      )}
    </form>
  );
}
