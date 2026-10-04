import { MEMBER_ICONS } from '@/components/icons';
// Choix d'une icône de profil (boutons radio, fonctionne sans JavaScript).
export function IconPicker({ name = 'icon', value }: {
    name?: string;
    value?: string | null;
}) {
    return <fieldset className="icon-picker"><legend>Icône</legend>
        <label className="icon-opt none" title="Initiale"><input type="radio" name={name} value="" defaultChecked={!value || !(value in MEMBER_ICONS)}/><span>Aa</span></label>
        {Object.entries(MEMBER_ICONS).map(([key, { icon: Glyph, label }]) => <label className="icon-opt" key={key} title={label}><input type="radio" name={name} value={key} defaultChecked={value === key}/><span><Glyph size={18}/></span></label>)}
    </fieldset>;
}
