import { Reveal } from "@/components/reveal";
import { contactDetails } from "@/lib/contact";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Contact",
  description:
    "Get in touch with Austin Buhl by email or phone. Based in Knoxville, TN.",
  path: "/contact/",
});

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-safe py-7 sm:py-16">
      <Reveal when="mount">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Contact
        </h1>
      </Reveal>
      <Reveal when="mount" delayMs={80}>
        <p className="mt-2 font-mono text-sm text-muted">
          {contactDetails.locationLine}
        </p>
      </Reveal>
      <Reveal when="mount" delayMs={140} className="mt-8 space-y-6 text-base leading-relaxed text-muted">
        <p>
          Email{" "}
          <a
            href={`mailto:${contactDetails.email}`}
            className="text-accent hover:underline"
          >
            {contactDetails.email}
          </a>
          .
        </p>
        <p>
          <a
            href={`tel:${contactDetails.phoneTel}`}
            className="text-foreground hover:text-accent"
          >
            {contactDetails.phoneDisplay}
          </a>
        </p>
        <p>Based in Knoxville, TN.</p>
      </Reveal>
    </main>
  );
}
