import { T, useContent, useList } from "../editable";
import { Picture } from "../picture";
import { SignInForm } from "../components/admin/SignInPage";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { TINTS } from "../components/TintCard";

/**
 * The way into the shop's own side: the mark, what is behind the door — the
 * day's orders, the prices by size, the cakes that are sold out — and the
 * form, beside a photograph of the counter on the pink tint.
 */
export default function AdminSignIn() {
  const points = useList<string>("pages.admin.signin.points");
  const note = useContent("pages.admin.signin.note");
  return (
    <div className="grid min-h-svh bg-ground font-body text-ink lg:grid-cols-2">
      <div className="flex flex-col justify-center gap-10 p-8 sm:p-12 lg:p-16">
        <Logo />
        <div className="w-full max-w-sm">
          <T k="pages.admin.signin.title" as="h1" className="text-3xl font-bold text-ink" />
          <T k="pages.admin.signin.description" as="p" className="mt-2 text-sm text-ink-soft" />
          <ul className="mt-6 flex flex-col gap-2.5 text-sm text-ink">
            {points.map((p, i) => (
              <li key={p} className="flex items-start gap-2.5"><Icon name="check" size={16} className="mt-0.5" /><T k={`pages.admin.signin.points.${i}`} /></li>
            ))}
          </ul>
          <div className="mt-8"><SignInForm to="/admin" note={note} /></div>
        </div>
      </div>
      <div className={`relative hidden overflow-hidden lg:block ${TINTS[0]}`}>
        <Picture src="/images/cakes-salted-caramel-coffee.jpg" alt="" loading="eager" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </div>
  );
}
