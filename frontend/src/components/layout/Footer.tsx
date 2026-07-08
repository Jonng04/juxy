import { useState, useEffect } from "react";
import { Button, message, Tooltip } from "antd";
import { Icon } from "@iconify/react";
import { useNavigate } from "react-router-dom";
import { API_URL } from "../../lib/api";

export default function Footer() {
  const navigate = useNavigate();
  const [version, setVersion] = useState("1.0.0");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/v1`)
      .then(res => res.json())
      .then(data => {
        if (data && data.version) {
          setVersion(data.version);
        }
      })
      .catch(() => {});
  }, []);

  const handleCheckUpdate = async () => {
    setChecking(true);
    try {
      const res = await fetch(`${API_URL}/api/system/version`);
      const data = await res.json();
      if (data.current) setVersion(data.current);

      if (data.hasUpdate) {
        message.success(`Có bản cập nhật ${data.latest}. Đang mở trang cập nhật...`);
        navigate('/system/update');
        return;
      }

      if (data.success) {
        message.success(`Phiên bản ${data.current || version} đang là phiên bản mới nhất!`);
      } else {
        message.warning(data.error || 'Không kiểm tra được phiên bản remote');
      }
    } catch (err: any) {
      message.error(err.message || 'Không kiểm tra được cập nhật');
    } finally {
      setChecking(false);
    }
  };

  return (
    <footer className="w-full py-4 px-6 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between text-sm text-slate-500 mt-auto">
      <div className="flex items-center gap-2 mb-2 sm:mb-0">
        <Icon icon="solar:ghost-smile-line-duotone" className="text-emerald-500 text-lg" />
        <span className="font-semibold text-slate-700">Kiro Account Pool</span>
        <span className="text-slate-400">© 2026</span>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100 font-mono text-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          v{version}
        </div>
        <Tooltip title="Kiểm tra phiên bản mới">
          <Button 
            type="dashed" 
            size="small" 
            loading={checking}
            icon={<Icon icon="solar:cloud-download-line-duotone" />}
            onClick={handleCheckUpdate}
            className="text-emerald-600 border-emerald-200 hover:text-emerald-700 hover:border-emerald-300 bg-emerald-50"
          >
            Check update
          </Button>
        </Tooltip>
      </div>
    </footer>
  );
}
