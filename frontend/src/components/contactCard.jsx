import { UserIcon } from "lucide-react";

const ContactCard = ({
  conversation,
  currentUserId,
  onSelect,
  onlineUsers,
}) => {
  const participant = conversation.participants[0];

  const isOnline = onlineUsers[String(participant?.id)];

  const lastMessageTime = conversation.last_message_at
    ? new Date(conversation.last_message_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return (
    <>
      <div
        className=" rounded-lg flex items-center justify-center gap-5 cursor-pointer p-3"
        onClick={onSelect}
      >
        {/* <img
                  src={BackImage}
                  alt="just an image"
                  width={40}
                  className="border border-white rounded-4xl"
                /> */}
        <div className="relative">
          <UserIcon />
          <span
            className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-white ${
              isOnline ? "bg-green-500" : "bg-gray-400"
            }`}
          />
        </div>
        <div className="flex flex-col ">
          <p className="text-lg">{participant?.username}</p>
          <p className="font-light text-sm truncate w-50">
            {conversation.last_message || "No messages yet"}
          </p>
        </div>
        <p className="text-sm font-light">{lastMessageTime}</p>
      </div>
    </>
  );
};

export default ContactCard;
