import { useState, useEffect } from "react";

type Profile = {
  name: string;
  bio: string;
  photo: string;
  handle?: string;
  alerts?: boolean;
};
export function AgeCheck({
  scope,
  confirmed = false,
}: {
  scope: string;
  confirmed?: boolean;
}) {
  const key = "age-confirmed:" + scope;
  const [checked, setChecked] = useState(
    () =>
      confirmed ||
      (typeof window !== "undefined" && sessionStorage.getItem(key) === "yes"),
  );
  return (
    <label className="check age">
      <input
        type="checkbox"
        name="adult"
        checked={checked}
        required
        onChange={(e) => {
          const value = e.target.checked;
          setChecked(value);
          if (!confirmed) {
            if (value) sessionStorage.setItem(key, "yes");
            else sessionStorage.removeItem(key);
          }
        }}
      />{" "}
      I’m 18 or older
    </label>
  );
}
function Portrait({ value }: { value: string }) {
  return (
    <span className="portrait">
      {value.startsWith("https://") || value.startsWith("blob:") ? (
        <img alt="" src={value} />
      ) : (
        value
      )}
    </span>
  );
}
export function ProfileView({
  profile,
  signOut,
  demo,
}: {
  profile: Profile;
  signOut: () => void;
  demo: boolean;
}) {
  return (
    <article className="identity">
      <div className="cover">
        <img src="/hearts.svg" alt="" />
      </div>
      <div className="inset">
        <div className="bar">
          <Portrait value={profile.photo} />
          <a className="primary" href="/profile/edit">
            Edit profile
          </a>
        </div>
        <h2>{profile.name}</h2>
        {profile.handle && (
          <a className="handle" href={"/u/" + profile.handle}>
            @{profile.handle} →
          </a>
        )}
        <p>
          {profile.bio ||
            "Add a short bio to introduce yourself to people who take your quiz."}
        </p>
        <section className="visibility">
          <h3>What guests see</h3>
          <p>Your name, avatar and bio appear on your invitations.</p>
          {profile.handle ? (
            <>
              <p>
                Only live quizzes you choose to list appear on your public page.
              </p>
              <a href={"/u/" + profile.handle}>View public profile →</a>
            </>
          ) : (
            <p>You have no public profile page. Add a handle to create one.</p>
          )}
        </section>
        <div className="bar accountActions">
          <span>18+ confirmed</span>
          <button onClick={signOut}>
            {demo ? "Reset demo access" : "Sign out"}
          </button>
        </div>
      </div>
    </article>
  );
}
export function ProfileEditor({
  profile,
  demo,
  alertsEnabled,
  scope,
  save,
}: {
  profile?: Profile;
  demo: boolean;
  alertsEnabled: boolean;
  scope: string;
  save: (f: FormData, avatar: string) => void;
}) {
  const [avatar, photo] = useState(profile?.photo || "🍒");
  const [preview, setPreview] = useState("");
  const [handle, setHandle] = useState(profile?.handle || "");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <article className="editor">
      <small>{profile ? "My profile" : "Welcome"}</small>
      <h2>{profile ? "Edit profile" : "Create your profile"}</h2>
      <p>Guests see your name, avatar and bio before taking a quiz.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(new FormData(e.currentTarget), avatar);
        }}
      >
        <div className="picker">
          <Portrait value={preview || avatar} />
          <div>
            <b>Choose an avatar</b>
            <div className="icons">
              {["🍒", "🌻", "🌙", "🪴"].map((a, i) => (
                <button
                  type="button"
                  key={a}
                  aria-label={["Cherries", "Sunflower", "Moon", "Plant"][i]}
                  aria-pressed={!preview && a === avatar}
                  onClick={(e) => {
                    const file = e.currentTarget.form?.elements.namedItem(
                      "image",
                    ) as HTMLInputElement;
                    if (file) {
                      file.value = "";
                      file.setCustomValidity("");
                    }
                    setPreview("");
                    photo(a);
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
        </div>
        {!demo && (
          <label>
            Upload a photo{" "}
            <span className="hint">JPEG, PNG or WebP · 2 MB max</span>
            <input
              type="file"
              name="image"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                const invalid =
                  file &&
                  (file.size > 2097152 ||
                    !["image/jpeg", "image/png", "image/webp"].includes(
                      file.type,
                    ));
                e.target.setCustomValidity(
                  invalid ? "Choose a JPEG, PNG or WebP up to 2 MB." : "",
                );
                e.target.reportValidity();
                setPreview(file && !invalid ? URL.createObjectURL(file) : "");
              }}
            />
          </label>
        )}
        <label>
          Display name
          <input
            name="name"
            defaultValue={profile?.name}
            required
            maxLength={40}
            pattern=".*\S.*"
            placeholder="Your name or nickname"
          />
        </label>
        <label>
          Short bio <span className="hint">Optional</span>
          <textarea
            name="bio"
            defaultValue={profile?.bio}
            rows={3}
            maxLength={180}
            placeholder="A few things you love…"
          />
        </label>
        <label>
          Public handle <span className="hint">Optional</span>
          <input
            name="handle"
            value={handle}
            onChange={(e) => setHandle(e.target.value.toLowerCase())}
            pattern="[a-z0-9][a-z0-9\-]{2,39}"
            placeholder="e.g. sam-lee"
            maxLength={40}
            autoCapitalize="none"
          />
        </label>
        <p className="hint">
          {handle
            ? "Your page will be at /u/" + handle + ". "
            : "Leave blank to skip the public page. "}
          Use 3–40 lowercase letters, numbers or hyphens. Only quizzes you mark
          for listing appear here.
        </p>
        {alertsEnabled && (
          <label className="check">
            <input
              type="checkbox"
              defaultChecked={profile?.alerts}
              name="alerts"
            />
            Email me about matches
          </label>
        )}
        <AgeCheck scope={scope} confirmed={Boolean(profile)} />
        <div className="saveRow">
          {profile && <a href="/profile">Cancel</a>}
          <button className="primary">Save profile</button>
        </div>
      </form>
    </article>
  );
}
