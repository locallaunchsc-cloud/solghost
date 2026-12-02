import { APP_NAME } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/section-heading";

export function DownloadSection() {
  const apkUrl = process.env.NEXT_PUBLIC_APK_URL?.trim();

  return (
    <section id="download" className="py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <SectionHeading
            eyebrow="Android APK · devnet beta"
            title={apkUrl ? "Install the devnet beta." : "The APK is built in CI."}
            lede={`${APP_NAME} is Android-first. The beta signs Circle devnet USDC with a durable nonce and can pass that signature by QR or Bluetooth. It is not a mainnet wallet.`}
          />
          <p
            id="apk-status"
            className="mt-5 max-w-xl text-sm leading-6 text-pretty text-muted-foreground"
          >
            {apkUrl
              ? "This build is debug-signed for sideloading. Install it before you need it. During a shutdown, someone who already has the file can pass it phone to phone."
              : "GitHub Actions uploads app-debug.apk as a workflow artifact. Set NEXT_PUBLIC_APK_URL to that file, or to a release URL, and this button becomes the download. Until then there is no file on this page."}{" "}
            Don&apos;t install an APK a stranger sends you and calls {APP_NAME}.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {apkUrl ? (
              <Button
                nativeButton={false}
                render={<a href={apkUrl} />}
                aria-describedby="apk-status"
                className="h-12 rounded-full px-6 text-base"
              >
                Download devnet beta APK
              </Button>
            ) : (
              <Button
                type="button"
                disabled
                aria-describedby="apk-status"
                className="h-12 rounded-full px-6 text-base"
              >
                APK builds in CI
              </Button>
            )}
            <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-muted-foreground">
              Devnet beta
            </span>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[280px]" aria-hidden="true">
          <p className="mb-3 text-center font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            Example screen
          </p>
          <div className="rounded-[2rem] border border-white/15 bg-[#100c18] p-3 shadow-[0_24px_80px_-32px_rgba(153,69,255,0.7)]">
            <div className="rounded-[1.5rem] border border-white/10 bg-black/50 px-4 py-5">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span>No service</span>
                <span className="text-[#c9a6ff]">Devnet beta</span>
              </div>
              <p className="mt-6 font-heading text-sm font-bold">{APP_NAME}</p>
              <p className="mt-6 text-xs text-muted-foreground">To a friend</p>
              <p className="mt-1 font-heading text-4xl font-bold tracking-tight">8 USDC</p>
              <p className="mt-6 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-xs leading-5 text-muted-foreground">
                Signed on this phone. The internet cannot see it yet.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
