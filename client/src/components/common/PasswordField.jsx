import { useId, useMemo, useState } from "react";
import eyeIcon from "../../assets/Icons/eye.png";
import eyeOffIcon from "../../assets/Icons/eye-off.png";

function RuleRow({ ok, label }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        alignItems: "center",
        fontSize: 12,
        opacity: 0.9,
      }}
    >
      <span style={{ width: 16, textAlign: "center" }}>
        {ok ? "✅" : "✗"}
      </span>
      <span>{label}</span>
    </div>
  );
}

export default function PasswordField({
  label,
  placeholder = "Password",
  value,
  onChange,
  autoComplete,
  showRules = false,
  rules = null,
}) {
  const id = useId();
  const [show, setShow] = useState(false);

  const computedRules = useMemo(() => {
    if (!showRules) return null;

    const v = value || "";
    return rules || {
      min8: v.length >= 8,
      upper: /[A-Z]/.test(v),
      lower: /[a-z]/.test(v),
      number: /[0-9]/.test(v),
    };
  }, [value, showRules, rules]);

  return (
    <div style={{ display: "grid", gap: 6 }}>
      {label && (
        <label htmlFor={id} style={{ fontSize: 12, opacity: 0.9 }}>
          {label}
        </label>
      )}

      <div style={{ position: "relative" }}>
        <input
          id={id}
          placeholder={placeholder}
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          style={{
            paddingRight: 44,
            width: "100%",
          }}
        />

        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          style={{
            position: "absolute",
            right: 8,
            top: "50%",
            transform: "translateY(-50%)",
            padding: 6,
            border: "1px solid #444",
            borderRadius: 8,
            background: "transparent",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img
            src={show ? eyeOffIcon : eyeIcon}
            alt=""
            style={{ width: 18, height: 18 }}
          />
        </button>
      </div>

      {computedRules && (
        <div style={{ display: "grid", gap: 4, marginTop: 4 }}>
          <RuleRow ok={computedRules.upper} label="Uppercase letter" />
          <RuleRow ok={computedRules.lower} label="Lowercase letter" />
          <RuleRow ok={computedRules.number} label="Number" />
          <RuleRow ok={computedRules.min8} label="At least 8 characters" />
        </div>
      )}
    </div>
  );
}
