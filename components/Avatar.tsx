import type { Runner } from "../lib/types";
import { initials } from "../lib/ui";

/** Foto profilo del runner, oppure le sue iniziali. */
export function Avatar({ runner, size = 38 }: { runner?: Runner | null; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.36) };
  if (runner?.avatarVersion)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="avatar avatar-img" style={style} src={`/api/avatar/${runner.id}?v=${runner.avatarVersion}`} alt="" loading="lazy" />
    );
  return (
    <span className="avatar" style={style} aria-hidden>
      {runner ? initials(runner.name) : "?"}
    </span>
  );
}
