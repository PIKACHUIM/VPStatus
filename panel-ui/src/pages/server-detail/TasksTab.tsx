import { useEffect, useState } from "react";
import { Table, Button, Form, Input, Space, App, Popconfirm } from "antd";
import { DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import { api } from "../../api/client";

interface Task { id: string; schedule: string; command: string; }

export default function TasksTab({ serverId }: { serverId: string }) {
  const { message } = App.useApp();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const load = () => {
    setLoading(true);
    api.tasks(serverId).then(d => setTasks(Array.isArray(d) ? d as Task[] : [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [serverId]);

  const onAdd = async (v: Task) => {
    await api.taskCreate(serverId, { ...v, id: crypto.randomUUID() });
    message.success("Task created");
    form.resetFields();
    load();
  };

  return (
    <>
      <Form form={form} layout="inline" onFinish={onAdd} style={{ marginBottom: 12 }}>
        <Form.Item name="schedule" rules={[{ required: true }]}>
          <Input placeholder="* * * * *" style={{ width: 140 }} />
        </Form.Item>
        <Form.Item name="command" rules={[{ required: true }]}>
          <Input placeholder="Command" style={{ width: 240 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit">Add</Button>
        <Button icon={<ReloadOutlined />} onClick={load} loading={loading} />
      </Form>
      <Table rowKey="id" dataSource={tasks} size="small"
        columns={[
          { title: "Schedule", dataIndex: "schedule" },
          { title: "Command", dataIndex: "command" },
          { title: "Actions", render: (_, r) => (
            <Popconfirm title="Delete?" onConfirm={async () => { await api.taskDelete(serverId, r.id); load(); }}>
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )},
        ]}
      />
    </>
  );
}
