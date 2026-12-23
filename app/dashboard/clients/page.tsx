"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Trash2, Pencil } from "lucide-react";
import {
  Search,
  Users,
  ExternalLink,
  Plus,
  X,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import api from "@/utils/api";
import { getSafeUiErrorMessage } from "@/utils/safeErrors";
import Pagination from "@/components/Pagination";

export default function ClientsPage() {
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteClientId, setDeleteClientId] = useState<string | null>(null);
  const [deleteClientName, setDeleteClientName] = useState("");

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    pin: "",
    forecastDays: "15",
    transitTime: "5",
  });

  type Client = {
    id: string;
    username: string;
    forecastDays: number;
    transitTime: number;
    isValid: boolean;
    role: string;
  };

  const [clients, setClients] = useState<Client[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [clientPage, setClientPage] = useState(1);
  const [clientPageSize, setClientPageSize] = useState(10);

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    const token = localStorage.getItem("accessToken");

    try {
      const res = await api.get(
        `/api/auth/user`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const users = res.data?.data;
      setClients(Array.isArray(users) ? users : []);
    } catch (error) {
      toast.error("Failed to load clients");
    }
  };

  const handleDeleteClient = async (clientId: string) => {

    try {

      setDeletingId(clientId);

      const token = localStorage.getItem("accessToken");

      await api.delete(
        `/api/auth/admin/user/${clientId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setClients((prev) =>
        prev.filter((client) => client.id !== clientId)
      );

      toast.success("Client deleted successfully");

    } catch (error) {

      toast.error("Failed to delete client");

    } finally {

      setDeletingId(null);
    }
  };

  const handleToggleStatus = async (client: Client) => {
    try {
      const token = localStorage.getItem("accessToken");
      await api.put(
        `/api/auth/user/${client.id}`,
        {
          ...client,
          isValid: !client.isValid
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      setClients((prev) =>
        prev.map((c) => c.id === client.id ? { ...c, isValid: !client.isValid } : c)
      );
      toast.success(`Client ${client.isValid ? 'deactivated' : 'activated'} successfully`);
    } catch (error) {
      toast.error("Failed to update status");
    }
  };

  const filteredClients = clients.filter((client) =>
    client.role !== 'ROLE_ADMIN' && client.username.toLowerCase().includes(searchTerm.toLowerCase())
  );


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setIsSubmitting(true);

    if (formData.pin && !/^\d{4}$/.test(formData.pin)) {
      setSubmitError("4-digit PIN must be exactly 4 numeric digits.");
      setIsSubmitting(false);
      return;
    }

    try {


      const token = localStorage.getItem("accessToken");

      await api.post(
        `/api/auth/admin/create-user`,
        {
          username: formData.username,
          email: formData.email,
          password: formData.password,
          pin: formData.pin || undefined,
          role: "USER", // always create client as USER
          forecastDays: parseInt(formData.forecastDays),
          transitTime: parseInt(formData.transitTime)
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      // Adding to dummy list for demo purposes
      await fetchClients();

      toast.success("Client created successfully!");
      setIsAddModalOpen(false);
      setFormData({
        username: "",
        email: "",
        password: "",
        pin: "",
        forecastDays: "15",
        transitTime: "5",
      });
    } catch (error: any) {
      setSubmitError(
        getSafeUiErrorMessage(
          error.response?.data?.message,
          "Failed to create client. Please try again."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };


  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };
  return (
    <main className="flex-grow p-6 w-full max-w-[1400px] mx-auto flex flex-col gap-6">
      <div className="flex flex-col gap-6">
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-4 border-b border-gray-100">
            <h2 className="text-xl font-bold text-[#1c5ba9] flex items-center gap-2 uppercase tracking-wide">
              <Users size={20} />
              Clients List
            </h2>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search clients..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setClientPage(1);
                  }}
                  className="pl-10 pr-4 py-2 border border-blue-100 bg-gray-50 font-semibold rounded focus:ring-1 focus:ring-[#1c5ba9]/30 focus:outline-none transition-all text-sm w-full"
                />
              </div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-[#1c5ba9] hover:bg-[#154682] text-white text-sm font-bold rounded shadow-sm transition-colors uppercase tracking-wide whitespace-nowrap"
              >
                <Plus size={16} /> Add Client
              </button>
            </div>
          </div>

          <div className="overflow-x-auto overflow-y-auto max-h-[500px] border border-gray-200 rounded-lg">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="sticky top-0 bg-[#f0f4f8] text-gray-700 border-b border-gray-200 font-semibold z-10">
                <tr>
                  <th className="px-6 py-4 border-r border-gray-200">SRL No.</th>
                  <th className="px-6 py-4 border-r border-gray-200">Username</th>
                  <th className="px-6 py-4 border-r border-gray-200">Forecasting Days</th>
                  <th className="px-6 py-4 border-r border-gray-200">Transit Time</th>
                  <th className="px-6 py-4 border-r border-gray-200 text-center">Status</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-400 font-medium">
                      No clients found.
                    </td>
                  </tr>
                ) : (
                  filteredClients
                    .slice((clientPage - 1) * clientPageSize, clientPage * clientPageSize)
                    .map((client, index) => {
                      const srl = (clientPage - 1) * clientPageSize + index + 1;
                      return (
                        <tr
                          key={client.id}
                          onClick={() => router.push(`/dashboard/clients/${client.id}`)}
                          className="hover:bg-blue-50/50 transition-colors group cursor-pointer"
                        >
                          <td className="px-6 py-5 border-r border-gray-100 text-blue-600 font-bold font-mono">
                            {srl}
                          </td>

                          <td className="px-6 py-5 border-r border-gray-100 font-bold text-gray-800">
                            <span>{client.username}</span>
                          </td>

                          <td className="px-6 py-5 border-r border-gray-100 font-semibold text-gray-600">
                            {client.forecastDays} Days
                          </td>

                          <td className="px-6 py-5 border-r border-gray-100 font-semibold text-gray-600">
                            {client.transitTime} Days
                          </td>

                          <td className="px-6 py-5 border-r border-gray-100 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleStatus(client);
                              }}
                              className={`px-4 py-1 rounded-full text-xs font-bold uppercase transition-colors
                                ${client.isValid
                                  ? "bg-green-100 text-green-700 hover:bg-green-200"
                                  : "bg-red-100 text-red-700 hover:bg-red-200"
                                }`}
                            >
                              {client.isValid ? "ACTIVE" : "INACTIVE"}
                            </button>
                          </td>
                          <td className="px-6 py-5 text-center">
                            <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(`/dashboard/clients/${client.id}`);
                                }}
                                className="p-1.5 rounded hover:bg-blue-100 text-[#1c5ba9]"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteClientId(client.id);
                                  setDeleteClientName(client.username);
                                }}
                                disabled={deletingId === client.id}
                                className="p-1.5 rounded hover:bg-red-100 text-red-500 disabled:opacity-50"
                              >
                                {deletingId === client.id ? (
                                  <Loader2 size={16} className="animate-spin" />
                                ) : (
                                  <Trash2 size={16} />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={clientPage}
            totalItems={filteredClients.length}
            pageSize={clientPageSize}
            onPageChange={setClientPage}
            pageSizeOptions={[5, 10, 20, 50]}
            onPageSizeChange={(sz) => { setClientPageSize(sz); setClientPage(1); }}
          />
        </div>
      </div>

      {/* Add Client Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 uppercase tracking-wide">
                <Users size={18} className="text-[#1c5ba9]" />
                Create New Client
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
              {submitError && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg border border-red-100 text-sm flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <p>{submitError}</p>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Username</label>
                <input
                  type="text"
                  name="username"
                  required
                  value={formData.username}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-[#1c5ba9]/50 focus:border-[#1c5ba9] transition-colors outline-none text-sm font-medium"
                  placeholder="e.g. Acme Corp"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-[#1c5ba9]/50 focus:border-[#1c5ba9] transition-colors outline-none text-sm font-medium"
                    placeholder="client@example.com"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                    Password
                  </label>

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      required
                      value={formData.password}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 pr-12 border border-gray-300 rounded focus:ring-2 focus:ring-[#1c5ba9]/50 focus:border-[#1c5ba9] transition-colors outline-none text-sm font-medium"
                      placeholder="••••••••"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1c5ba9]"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">4-Digit Login PIN (Optional)</label>
                <input
                  type="password"
                  name="pin"
                  inputMode="numeric"
                  maxLength={4}
                  value={formData.pin}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                    }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-[#1c5ba9]/50 focus:border-[#1c5ba9] transition-colors outline-none text-sm font-mono tracking-widest"
                  placeholder="Optional 4 digits (e.g. 1234)"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Forecasting Days</label>
                  <select
                    name="forecastDays"
                    value={formData.forecastDays}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-[#1c5ba9]/50 focus:border-[#1c5ba9] transition-colors outline-none text-sm font-medium bg-white"
                  >
                    <option value="7">7 Days</option>
                    <option value="10">10 Days</option>
                    <option value="15">15 Days</option>
                    <option value="21">21 Days</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Transit Time</label>
                  <select
                    name="transitTime"
                    value={formData.transitTime}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-[#1c5ba9]/50 focus:border-[#1c5ba9] transition-colors outline-none text-sm font-medium bg-white"
                  >
                    <option value="3">3 Days</option>
                    <option value="5">5 Days</option>
                    <option value="7">7 Days</option>
                    <option value="10">10 Days</option>
                  </select>
                </div>
              </div>


              <div className="mt-4 flex gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 font-bold rounded hover:bg-gray-200 transition-colors uppercase text-sm tracking-wide"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2 bg-[#1c5ba9] text-white font-bold rounded hover:bg-[#154682] transition-colors uppercase text-sm tracking-wide flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : "Create Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {deleteClientId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">

            <div className="flex flex-col items-center text-center">

              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
                <Trash2 className="text-red-500" size={28} />
              </div>

              <h2 className="text-xl font-bold text-gray-800">
                Delete Client?
              </h2>

              <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                Are you sure you want to delete
                <span className="font-bold text-gray-700">
                  {" "} {deleteClientName}
                </span>
                ? <br />
                This action cannot be undone.
              </p>

              <div className="flex gap-3 w-full mt-6">

                <button
                  onClick={() => {
                    setDeleteClientId(null);
                    setDeleteClientName("");
                  }}
                  className="flex-1 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold transition-colors"
                >
                  Cancel
                </button>

                <button
                  onClick={async () => {
                    await handleDeleteClient(deleteClientId);

                    setDeleteClientId(null);
                    setDeleteClientName("");
                  }}
                  disabled={deletingId === deleteClientId}
                  className="flex-1 py-2.5 rounded-lg bg-red-500 hover:bg-red-600 text-white font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {deletingId === deleteClientId ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={16} />
                      Delete
                    </>
                  )}
                </button>

              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
