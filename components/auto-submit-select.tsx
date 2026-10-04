'use client';
// Select qui envoie son formulaire dès qu'on change la valeur (réaffectation en un clic).
export function AutoSubmitSelect({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return <select {...props} onChange={e => e.currentTarget.form?.requestSubmit()}>{children}</select>;
}
