import { APP_NAME, APP_SHARE_LINE, splitTagline } from "@/lib/brand";

/** Layout for the Open Graph and Twitter card. Satori needs flex, not Tailwind. */
export function SocialCard() {
  const { lead, accent } = splitTagline();

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#07060d",
        backgroundImage:
          "radial-gradient(circle at 8% 0%, rgba(153,69,255,0.55), transparent 34%), radial-gradient(circle at 100% 100%, rgba(20,241,149,0.28), transparent 36%)",
        padding: "68px 72px",
        fontFamily: "Syne",
        color: "#f4f0ff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: 99,
            backgroundColor: "#9945ff",
            display: "flex",
          }}
        />
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: 99,
            backgroundColor: "#14f195",
            marginLeft: -6,
            display: "flex",
          }}
        />
        <div
          style={{
            marginLeft: 18,
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 3,
            color: "#d9d3ea",
            display: "flex",
          }}
        >
          {APP_NAME.toUpperCase()}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            fontSize: 86,
            fontWeight: 700,
            lineHeight: 0.95,
            letterSpacing: -2,
            display: "flex",
          }}
        >
          {lead}
        </div>
        {accent ? (
          <div
            style={{
              fontSize: 86,
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: -2,
              color: "#14f195",
              display: "flex",
            }}
          >
            {accent}
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <div
          style={{
            fontSize: 26,
            fontWeight: 500,
            color: "#c4bdd6",
            display: "flex",
            whiteSpace: "nowrap",
          }}
        >
          {APP_SHARE_LINE}
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 99,
              backgroundColor: "#9945ff",
              display: "flex",
            }}
          />
          <div
            style={{
              width: 56,
              height: 2,
              backgroundColor: "#3a3354",
              margin: "0 8px",
              display: "flex",
            }}
          />
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 99,
              backgroundColor: "#14f195",
              display: "flex",
            }}
          />
        </div>
      </div>
    </div>
  );
}
