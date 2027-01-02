import { SettingsButton } from "@brainy/ui";

/** What stands in the same corner on every screen: the menu, and what one sees here. */
export function Tools({ onMenu, help, onHelp }: { onMenu(): void; help: boolean; onHelp(): void }) {
  return (
    <div className="pw-tools">
      <SettingsButton open={false} onPress={onMenu} />
      <button
        type="button"
        className="b-button b-help-sign"
        data-look="quiet"
        aria-label="מה רואים כאן?"
        aria-expanded={help}
        onClick={onHelp}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.700 9.100a3.400 3.400 0 1 1 5.200 2.900c-1.300.8-1.900 1.400-1.900 2.800M12 18.400v.1" />
        </svg>
      </button>
    </div>
  );
}
