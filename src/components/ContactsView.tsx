import { useMemo, useState } from 'react';
import { Mail, MapPin, Phone, Plus, Search, Users, X } from 'lucide-react';
import { Contact } from '../types';
import { Avatar } from './Avatar';

interface ContactsViewProps {
  contacts: Contact[];
  onAddContact: (contact: Omit<Contact, 'id'>) => void;
  onEmailContact: (email: string) => void;
}

type DirectoryFilter = 'all' | 'gal' | 'personal' | 'distribution';

export function ContactsView({
  contacts,
  onAddContact,
  onEmailContact,
}: ContactsViewProps) {
  const [directory, setDirectory] = useState<DirectoryFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(contacts[0]?.id ?? null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [organization, setOrganization] = useState('Acme Global Corp');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (directory !== 'all' && c.directory !== directory) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q) ||
        c.organization.toLowerCase().includes(q)
      );
    });
  }, [contacts, directory, query]);

  const selected = useMemo(
    () => filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onAddContact({
      name: name.trim(),
      email: email.trim(),
      title: title.trim() || 'External Partner',
      department: department.trim() || 'General',
      organization: organization.trim() || 'External',
      phone: phone.trim() || 'Not listed',
      location: location.trim() || 'Remote',
      directory: 'personal',
    });
    setName('');
    setEmail('');
    setTitle('');
    setDepartment('');
    setPhone('');
    setLocation('');
    setShowAddModal(false);
  };

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-white dark:bg-slate-950">
      {/* Main Directory List */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
            {(
              [
                { id: 'all', label: 'All Directory' },
                { id: 'gal', label: 'Organization GAL' },
                { id: 'distribution', label: 'Distribution Lists' },
                { id: 'personal', label: 'External & Personal' },
              ] as Array<{ id: DirectoryFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDirectory(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  directory === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search CardDAV / GAL..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Contact
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pl-6 pr-3 font-medium">Name</th>
                <th className="py-2.5 px-3 font-medium">Email Address</th>
                <th className="py-2.5 px-3 font-medium hidden md:table-cell">Department</th>
                <th className="py-2.5 px-3 font-medium hidden lg:table-cell">Directory</th>
                <th className="py-2.5 pl-3 pr-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.map((contact) => {
                const isSelected = selected?.id === contact.id;
                return (
                  <tr
                    key={contact.id}
                    onClick={() => setSelectedId(contact.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/60 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <td className="py-3 pl-6 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={contact.name} src={contact.avatar} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {contact.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {contact.title}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {contact.email}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 hidden md:table-cell">
                      {contact.department}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 hidden lg:table-cell">
                      {contact.directory === 'gal'
                        ? 'Organization GAL'
                        : contact.directory === 'distribution'
                          ? `Group (${contact.membersCount ?? 0})`
                          : 'Personal'}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEmailContact(contact.email);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Email
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Contact Profile Panel */}
      {selected && (
        <aside className="hidden lg:flex w-80 shrink-0 flex-col border-l border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 p-6 space-y-6 overflow-y-auto">
          <div className="flex items-center gap-3.5">
            <Avatar name={selected.name} src={selected.avatar} size="lg" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-950 dark:text-white truncate">
                {selected.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {selected.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEmailContact(selected.email)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            Compose Email
          </button>

          <div className="space-y-3 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Primary SMTP Address</div>
              <div className="font-mono text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                {selected.email}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Organization &amp; Unit</div>
              <div className="text-slate-900 dark:text-slate-100 mt-0.5">
                {selected.organization} · {selected.department}
              </div>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-mono">{selected.phone}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{selected.location}</span>
            </div>
            {selected.membersCount && (
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="tabular-nums">{selected.membersCount} subscribed members</span>
              </div>
            )}
          </div>

          {selected.aliases && selected.aliases.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Routed Aliases
              </div>
              <div className="space-y-1 font-mono text-xs text-slate-600 dark:text-slate-400">
                {selected.aliases.map((alias) => (
                  <div key={alias}>{alias}</div>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Add Contact Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Contact"
        >
          <form
            onSubmit={handleAddSubmit}
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Add Contact to CardDAV Directory
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Role / Title"
                  className="px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Department"
                  className="px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Organization"
                  className="px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone number"
                  className="px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Office location (e.g. Zurich, CH)"
                className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 rounded hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                Save Contact
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
