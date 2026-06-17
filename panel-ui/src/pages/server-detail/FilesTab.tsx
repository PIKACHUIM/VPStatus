import { useEffect, useState } from "react";
import { Table, Button, Space, Upload, Popconfirm, Input, Modal, App, Breadcrumb } from "antd";
import { FolderOutlined, FileOutlined, UploadOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons";
import { api } from "../../api/client";

interface FileEntry { name: string; path: string; is_dir: boolean; size: number; mod_time: number; mode: string; }

export default function FilesTab({ serverId }: { serverId: string }) {
  const { message } = App.useApp();
  const [path, setPath] = useState("/");
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const load = (p: string) => {
    setLoading(true);
    api.files(serverId, p).then((d: unknown) => { setFiles(d as FileEntry[]); setPath(p); }).finally(() => setLoading(false));
  };
  useEffect(() => { load("/"); }, [serverId]);

  const handleDelete = async (p: string) => {
    await api.fileDelete(serverId, p);
    message.success("Deleted");
    load(path);
  };

  const handleRename = (file: FileEntry) => {
    let newName = file.name;
    Modal.confirm({
      title: "Rename",
      content: <Input defaultValue={file.name} onChange={e => { newName = e.target.value; }} />,
      onOk: async () => {
        const dir = path.endsWith("/") ? path : path + "/";
        await api.fileRename(serverId, { from: file.path, to: dir + newName });
        load(path);
      },
    });
  };

  const pathParts = path.split("/").filter(Boolean);

  return (
    <>
      <Breadcrumb style={{ marginBottom: 8 }}
        items={[
          { title: <a onClick={() => load("/")}>root</a> },
          ...pathParts.map((p, i) => ({
            title: <a onClick={() => load("/" + pathParts.slice(0, i + 1).join("/"))}>{p}</a>
          }))
        ]}
      />
      <div style={{ marginBottom: 8 }}>
        <Upload showUploadList={false} customRequest={async ({ file, onSuccess }) => {
          const fd = new FormData();
          fd.append("file", file as File);
          fd.append("path", path.endsWith("/") ? path + (file as File).name : path + "/" + (file as File).name);
          const token = localStorage.getItem("access_token");
          await fetch(`/api/services/${serverId}/files/upload`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
          onSuccess?.(null);
          load(path);
        }}>
          <Button icon={<UploadOutlined />}>Upload</Button>
        </Upload>
      </div>
      <Table rowKey="path" dataSource={files} loading={loading} size="small"
        columns={[
          { title: "Name", dataIndex: "name", render: (n, r) => (
            <a onClick={() => r.is_dir ? load(r.path) : undefined}>
              {r.is_dir ? <FolderOutlined /> : <FileOutlined />} {n}
            </a>
          )},
          { title: "Size", dataIndex: "size", render: s => s > 0 ? `${(s/1024).toFixed(1)} KB` : "-" },
          { title: "Mode", dataIndex: "mode" },
          { title: "Modified", dataIndex: "mod_time", render: t => new Date(t * 1000).toLocaleString() },
          { title: "Actions", render: (_, r) => (
            <Space>
              <Button size="small" icon={<EditOutlined />} onClick={() => handleRename(r)} />
              <Button size="small" type="link" href={`/api/services/${serverId}/files/download?path=${encodeURIComponent(r.path)}`}>↓</Button>
              <Popconfirm title="Delete?" onConfirm={() => handleDelete(r.path)}>
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          )},
        ]}
      />
    </>
  );
}
